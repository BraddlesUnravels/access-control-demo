import { homedir } from 'node:os';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  assertResourcesFree,
  StageError,
  verifyProjectGateway,
} from '../../scripts/container-tests/docker.mjs';
import {
  assertJson,
  assertOwnerReadback,
  assertStatus,
} from '../../scripts/container-tests/http.mjs';
import { getStageTarget } from '../../scripts/container-tests/stage-target.mjs';
import { createStageInvite } from '../../scripts/container-tests/supabase.mjs';

const container = 'access-control-demo-appsec-20261222';
const image = 'access-control-demo:appsec-20261222';
const localEnv = {
  CONTAINER_NAME: container,
  CONTAINER_IMAGE: image,
  CONTAINER_PORT: '3110',
};
const ciEnv = {
  GITHUB_ACTIONS: 'true',
  RUNNER_ENVIRONMENT: 'github-hosted',
  RUNNER_OS: 'Linux',
  SUPABASE_CLI_VERSION: '2.114.0',
};
const customSocket = 'unix:///Volumes/NetacSSD/colima/default/docker.sock';
const linuxSocket = 'unix:///var/run/docker.sock';
const localBuilder =
  'Driver:        docker\nNodes:\nName: default\nEndpoint:      default\nStatus:        running';

const mockTarget = ({
  context = 'colima',
  socket = customSocket,
  profileSocket = socket,
  pinnedEndpoint = socket,
  builder = localBuilder,
}: {
  context?: string;
  socket?: string;
  profileSocket?: string;
  pinnedEndpoint?: string;
  builder?: string;
} = {}) =>
  vi.fn((command: string, args: string[]) => {
    const invocation = [command, ...args].join(' ');
    const endpointFormat = '--format {{.Endpoints.docker.Host}}';
    switch (invocation) {
      case 'docker context show':
        return context;
      case `docker context inspect ${context} ${endpointFormat}`:
        return socket;
      case 'colima status --profile default --json':
        return JSON.stringify({
          runtime: 'docker',
          docker_socket: profileSocket,
        });
      case `docker --host ${socket} context inspect default ${endpointFormat}`:
        return pinnedEndpoint;
      case `docker --host ${socket} buildx inspect default`:
        return builder;
      default:
        throw new Error('Unexpected inspection or mutation.');
    }
  });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('container-stage safety boundaries', () => {
  it.each([
    { DOCKER_HOST: 'tcp://example.invalid:2376' },
    { DOCKER_HOST: 'unix:///tmp/docker.sock' },
    { DOCKER_CONTEXT: 'other' },
    { BUILDKIT_HOST: 'ssh://example.invalid' },
    { BUILDX_BUILDER: 'colima' },
  ])('refuses Docker overrides before contacting a daemon', (override) => {
    const inspect = vi.fn();
    expect(() =>
      getStageTarget({ env: { ...localEnv, ...override }, inspect }),
    ).toThrow('override');
    expect(inspect).not.toHaveBeenCalled();
  });

  it.each([customSocket, `unix://${homedir()}/.colima/default/docker.sock`])(
    'binds the default daemon builder only after context and Colima agree on %s',
    (socket) => {
      const inspect = mockTarget({ socket });
      expect(getStageTarget({ env: localEnv, inspect })).toMatchObject({
        dockerHost: socket,
        builder: 'default',
        cliVersion: '2.111.0',
      });
      expect(inspect).toHaveBeenCalledWith('colima', [
        'status',
        '--profile',
        'default',
        '--json',
      ]);
      expect(inspect).toHaveBeenCalledWith('docker', [
        '--host',
        socket,
        'buildx',
        'inspect',
        'default',
      ]);
    },
  );

  it.each([
    { context: 'default' },
    { socket: 'ssh://example.invalid' },
    { socket: 'tcp://127.0.0.1:2376' },
    { socket: 'unix:///tmp/colima/default/docker.sock' },
    { socket: `${customSocket}.other` },
    { profileSocket: `unix://${homedir()}/.colima/default/docker.sock` },
    { pinnedEndpoint: linuxSocket },
  ])(
    'rejects a mismatched or unapproved endpoint before inspecting Buildx',
    (metadata) => {
      const inspect = mockTarget(metadata);
      expect(() => getStageTarget({ env: localEnv, inspect })).toThrow(
        StageError,
      );
      expect(
        inspect.mock.calls.some(([, args]) => args.includes('buildx')),
      ).toBe(false);
    },
  );

  it.each([
    localBuilder.replace('docker', 'remote'),
    localBuilder.replace('docker', 'docker-container'),
    localBuilder.replace(
      'Endpoint:      default',
      'Endpoint:      ssh://example.invalid',
    ),
    `${localBuilder}\nEndpoint:      other`,
    localBuilder.replace('running', 'inactive'),
    '',
  ])(
    'rejects an unverified builder even when its name is default',
    (builder) => {
      expect(() =>
        getStageTarget({ env: localEnv, inspect: mockTarget({ builder }) }),
      ).toThrow('Docker-driver node');
    },
  );

  it('uses the Ubuntu workflow defaults without requiring Colima', () => {
    const inspect = mockTarget({ context: 'default', socket: linuxSocket });
    expect(getStageTarget({ platform: 'linux', env: ciEnv, inspect })).toEqual({
      dockerHost: linuxSocket,
      builder: 'default',
      cliVersion: '2.114.0',
      containerName: 'access-control-demo-stage',
      imageName: 'access-control-demo:stage',
      hostPort: '3100',
    });
    expect(inspect.mock.calls.some(([command]) => command === 'colima')).toBe(
      false,
    );
  });

  it('does not accept a nonstandard Docker socket in hosted mode', () => {
    expect(() =>
      getStageTarget({
        platform: 'linux',
        env: ciEnv,
        inspect: mockTarget({ context: 'default', socket: customSocket }),
      }),
    ).toThrow('approved local socket');
  });

  it.each([
    { platform: 'darwin' as const, env: ciEnv },
    {
      platform: 'linux' as const,
      env: { GITHUB_ACTIONS: 'true', RUNNER_ENVIRONMENT: 'self-hosted' },
    },
    { platform: 'linux' as const, env: {} },
  ])(
    'keeps strict local requirements outside hosted Linux Actions',
    (options) => {
      const inspect = vi.fn();
      expect(() => getStageTarget({ ...options, inspect })).toThrow(StageError);
      expect(inspect).not.toHaveBeenCalled();
    },
  );
  it.each([
    ['access-control-demo-stage', image, '3110'],
    [container, 'access-control-demo:latest', '3110'],
    [container, image, '0.0.0.0:3110'],
    [container, image, '65536'],
  ])(
    'refuses non-dedicated identifiers or an invalid port',
    (name, tag, port) => {
      expect(() =>
        getStageTarget({
          env: {
            CONTAINER_NAME: name,
            CONTAINER_IMAGE: tag,
            CONTAINER_PORT: port,
          },
          inspect: vi.fn(),
        }),
      ).toThrow(StageError);
    },
  );

  it.each([
    [container, '', 'container already exists'],
    ['', 'occupied', 'image tag already exists'],
  ])(
    'stops at a collision without issuing a mutation',
    async (name, tag, reason) => {
      const docker = vi.fn((args: string[]) => {
        expect(args[1]).toBe('ls');
        return args[0] === 'container' ? name : tag;
      });
      await expect(
        assertResourcesFree(container, image, '3110', docker),
      ).rejects.toThrow(reason);
    },
  );

  it.each(['https://example.invalid', 'http://127.0.0.1:54321/other'])(
    'rejects a nonmatching API before sending fixture credentials',
    async (supabaseUrl) => {
      const fetch = vi.fn();
      vi.stubGlobal('fetch', fetch);
      await expect(
        createStageInvite({
          supabaseUrl,
          serviceRoleKey: 'unused',
          codeSecret: 'unused',
        }),
      ).rejects.toThrow('exact local Supabase API');
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it('refuses the identifier left by an earlier untagged build', async () => {
    const docker = vi.fn((args: string[]) => {
      expect(args[1]).toBe('ls');
      return args.includes('--filter') ? 'existing-image' : '';
    });
    await expect(
      assertResourcesFree(container, image, '3110', docker),
    ).rejects.toThrow('previous build');
  });

  it.each(['other-project', ''])(
    'rejects a gateway not labelled for the project',
    (label) => {
      const docker = (args: string[]) => {
        const format = args[3];
        if (format.includes('Ports'))
          return '[{"HostIp":"127.0.0.1","HostPort":"54321"}]';
        if (format.includes('Running')) return 'true';
        if (format.includes('Labels')) return label;
        throw new Error('Unexpected Docker operation.');
      };
      expect(() => verifyProjectGateway('access-control-demo', docker)).toThrow(
        StageError,
      );
    },
  );

  it('reports a status mismatch without including response data or the URL', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(new Response('private response', { status: 403 })),
    );
    await expect(
      assertStatus('Owner readback', 'http://example.invalid/?private', 200),
    ).rejects.toThrow(/^Owner readback: HTTP GET expected 200, actual 403\.$/);
  });

  it('identifies the scenario without exposing transport or JSON errors', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockRejectedValueOnce(new Error('private address'))
        .mockResolvedValueOnce(new Response('private response')),
    );
    const url = 'http://example.invalid/?private';
    await expect(assertJson('Owner readback', url, 200)).rejects.toThrow(
      /^Owner readback: HTTP GET expected 200, actual no response\.$/,
    );
    await expect(assertJson('Owner readback', url, 200)).rejects.toThrow(
      /^Owner readback: expected a JSON response\.$/,
    );
    expect(log).toHaveBeenCalledExactlyOnceWith(
      'Owner readback: HTTP GET expected 200, actual 200.',
    );
  });

  it('requires the same complete target row in a fresh owner list, independent of order', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const target = { id: 'target', status: 'scheduled', updated_at: 'before' };
    expect(() =>
      assertOwnerReadback(target, { data: [{ id: 'other' }, { ...target }] }),
    ).not.toThrow();
    for (const data of [
      [],
      [{ ...target, updated_at: 'after' }],
      [{ ...target, status: 'completed' }],
    ]) {
      expect(() => assertOwnerReadback(target, { data })).toThrow(
        'changed or disappeared',
      );
    }
  });
});
