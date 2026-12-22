import { homedir } from 'node:os';
import { run, StageError } from './docker.mjs';

const colimaSockets = [
  `unix://${homedir()}/.colima/default/docker.sock`,
  'unix:///Volumes/NetacSSD/colima/default/docker.sock',
];
const linuxSocket = 'unix:///var/run/docker.sock';

const verifyDaemonBuilder = (dockerHost, inspect) => {
  // --host gives Buildx's built-in "default" endpoint a different meaning
  // from the unqualified default context (often /var/run/docker.sock).
  const pinned = ['--host', dockerHost];
  if (
    inspect('docker', [
      ...pinned,
      'context',
      'inspect',
      'default',
      '--format',
      '{{.Endpoints.docker.Host}}',
    ]) !== dockerHost
  ) {
    throw new StageError(
      'Default Docker endpoint is not bound to the approved socket.',
    );
  }
  const builder = 'default';
  const info = inspect('docker', [...pinned, 'buildx', 'inspect', builder]);
  const lines = info.split('\n').map((line) => line.trim());
  const singleField = (key, value) => {
    const matches = lines.filter((line) => line.startsWith(`${key}:`));
    return (
      matches.length === 1 && matches[0].slice(key.length + 1).trim() === value
    );
  };
  if (
    !singleField('Driver', 'docker') ||
    !singleField('Endpoint', 'default') ||
    !singleField('Status', 'running')
  ) {
    throw new StageError(
      'Expected one running Docker-driver node on the pinned default endpoint.',
    );
  }
  return builder;
};

/** @param {{env?: Record<string, string | undefined>, platform?: NodeJS.Platform, inspect?: typeof run}} options */
export const getStageTarget = ({
  env = process.env,
  platform = process.platform,
  inspect = run,
} = {}) => {
  const hostedUbuntu =
    platform === 'linux' &&
    env.GITHUB_ACTIONS === 'true' &&
    env.RUNNER_ENVIRONMENT === 'github-hosted' &&
    env.RUNNER_OS === 'Linux';
  const context = hostedUbuntu ? 'default' : 'colima';
  const cliVersion = hostedUbuntu ? '2.114.0' : '2.111.0';
  if ((env.SUPABASE_CLI_VERSION ?? cliVersion) !== cliVersion) {
    throw new StageError(`Expected Supabase CLI ${cliVersion}.`);
  }

  const containerName =
    env.CONTAINER_NAME ?? (hostedUbuntu ? 'access-control-demo-stage' : '');
  const imageName =
    env.CONTAINER_IMAGE ?? (hostedUbuntu ? 'access-control-demo:stage' : '');
  const hostPort = env.CONTAINER_PORT ?? (hostedUbuntu ? '3100' : '');
  const ciNames =
    hostedUbuntu &&
    containerName === 'access-control-demo-stage' &&
    imageName === 'access-control-demo:stage';
  const suffix = /^access-control-demo-(appsec-[0-9]{8})$/.exec(
    containerName,
  )?.[1];
  if (!ciNames && (!suffix || imageName !== `access-control-demo:${suffix}`)) {
    throw new StageError(
      'Expected matching dedicated appsec container and image names.',
    );
  }
  if (
    !/^[1-9]\d{0,4}$/.test(hostPort) ||
    Number(hostPort) < 1024 ||
    Number(hostPort) > 65535
  ) {
    throw new StageError('Expected an unprivileged numeric TCP port.');
  }

  const sockets = hostedUbuntu ? [linuxSocket] : colimaSockets;
  if (
    (env.DOCKER_HOST && !sockets.includes(env.DOCKER_HOST)) ||
    (env.DOCKER_CONTEXT && env.DOCKER_CONTEXT !== context) ||
    env.BUILDX_BUILDER ||
    env.BUILDKIT_HOST
  ) {
    throw new StageError(
      'Unexpected Docker host, context or builder override.',
    );
  }
  if (inspect('docker', ['context', 'show']) !== context) {
    throw new StageError('Unexpected active Docker context.');
  }
  const endpointArgs = ['--format', '{{.Endpoints.docker.Host}}'];
  const dockerHost = inspect('docker', [
    'context',
    'inspect',
    context,
    ...endpointArgs,
  ]);
  if (
    !sockets.includes(dockerHost) ||
    (env.DOCKER_HOST && env.DOCKER_HOST !== dockerHost)
  ) {
    throw new StageError(
      'Docker context does not match an approved local socket.',
    );
  }
  if (!hostedUbuntu) {
    const profile = JSON.parse(
      inspect('colima', ['status', '--profile', 'default', '--json']),
    );
    if (profile.runtime !== 'docker' || profile.docker_socket !== dockerHost) {
      throw new StageError(
        'Default Colima profile does not match the Docker context socket.',
      );
    }
  }

  return {
    containerName,
    imageName,
    hostPort,
    cliVersion,
    dockerHost,
    builder: verifyDaemonBuilder(dockerHost, inspect),
  };
};
