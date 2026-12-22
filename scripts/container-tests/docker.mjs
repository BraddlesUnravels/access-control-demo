import { spawnSync } from 'node:child_process';
import { createServer } from 'node:net';

// Only fixed diagnostics and numeric statuses may cross the reporting boundary.
export class StageError extends Error {}

export const run = (command, args, { env = process.env } = {}) => {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env,
  });
  if (result.error || result.status !== 0) {
    throw new StageError(
      `${command} failed (exit ${result.status ?? 'unavailable'}).`,
    );
  }
  return result.stdout.trim();
};

// Docker has no create-only tag operation. Use a build label for the dedicated
// image identifier and never write a mutable tag in a shared daemon.
export const imageLabel = (image) => `org.access-control-demo.stage=${image}`;

export const assertImageFree = (image, docker) => {
  if (
    docker(['image', 'ls', '--quiet', image]) ||
    docker([
      'image',
      'ls',
      '-a',
      '--quiet',
      '--filter',
      `label=${imageLabel(image)}`,
    ])
  ) {
    throw new StageError(
      'Dedicated image tag already exists or was used by a previous build.',
    );
  }
};

export const assertResourcesFree = async (container, image, port, docker) => {
  if (
    docker(['container', 'ls', '-a', '--format', '{{.Names}}'])
      .split('\n')
      .includes(container)
  ) {
    throw new StageError('Dedicated container already exists.');
  }
  assertImageFree(image, docker);
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', () =>
      reject(new StageError('Loopback TCP port is unavailable.')),
    );
    server.listen(Number(port), '127.0.0.1', () =>
      server.close((error) =>
        error
          ? reject(new StageError('Loopback TCP port check failed.'))
          : resolve(),
      ),
    );
  });
};

export const verifyProjectGateway = (projectId, docker) => {
  const gateway = `supabase_kong_${projectId}`;
  const network = `supabase_network_${projectId}`;
  const inspect = (format) =>
    docker(['container', 'inspect', '--format', format, gateway]);
  const ports = JSON.parse(
    inspect('{{json (index .NetworkSettings.Ports "8000/tcp")}}'),
  );
  if (
    inspect('{{.State.Running}}') !== 'true' ||
    inspect('{{index .Config.Labels "com.supabase.cli.project"}}') !==
      projectId ||
    !Object.hasOwn(
      JSON.parse(inspect('{{json .NetworkSettings.Networks}}')),
      network,
    ) ||
    !ports?.some(
      ({ HostIp, HostPort }) =>
        ['127.0.0.1', '0.0.0.0'].includes(HostIp) && HostPort === '54321',
    )
  ) {
    throw new StageError(
      'Local Supabase gateway identity, network or published port did not match.',
    );
  }
  return network;
};
