import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const workflow = readFileSync(
  resolve(process.cwd(), '.github/workflows/release.yml'),
  'utf8',
);
const dispatchStep = workflow.split(
  '      - name: Post repository_dispatch evidence payload\n',
)[1];
const payloadScript = dispatchStep
  ?.split('        run: |\n')[1]
  ?.split('          http_code=')[0]
  ?.replace(/^          /gm, '');

if (!payloadScript) {
  throw new Error('Unable to find the release dispatch payload script.');
}

const sha = 'a'.repeat(40);
const digest = `sha256:${'b'.repeat(64)}`;
const environment = {
  ...process.env,
  SOURCE_REPOSITORY: 'BraddlesUnravels/access-control-demo',
  SOURCE_REPOSITORY_ID: '1298659298',
  RELEASE_ID: '42',
  RELEASE_TAG: 'main',
  SOURCE_COMMIT_SHA: sha,
  IMAGE_TAG: `braddlesunravelsacr.azurecr.io/access-control-demo:${sha}`,
  IMAGE_DIGEST: digest,
  SOURCE_RUN_ID: '42',
};

describe('release dispatch payload', () => {
  it('sends v2 nested release evidence and trimmed domain names', () => {
    const output = execFileSync(
      'bash',
      ['-c', `${payloadScript}\nprintf '%s' "$payload"`],
      {
        encoding: 'utf8',
        env: {
          ...environment,
          CUSTOM_DOMAINS: ' aca.braddlesunravels.online, www.example.com ',
        },
      },
    );

    expect(JSON.parse(output)).toEqual({
      event_type: 'single-container-web-release-v2',
      client_payload: {
        schemaVersion: 2,
        application: 'access-control-demo',
        environment: 'production',
        sourceRepository: 'BraddlesUnravels/access-control-demo',
        sourceRepositoryId: '1298659298',
        release: {
          releaseId: '42',
          releaseTag: 'main',
          sourceCommitSha: sha,
          imageTag: environment.IMAGE_TAG,
          imageDigest: digest,
          sourceRunId: '42',
        },
        customDomains: ['aca.braddlesunravels.online', 'www.example.com'],
      },
    });
  });

  it.each(['', ' , , '])(
    'rejects a domain configuration without hostnames',
    (customDomains) => {
      const result = spawnSync('bash', ['-c', payloadScript], {
        encoding: 'utf8',
        env: { ...environment, CUSTOM_DOMAINS: customDomains },
      });

      expect(result.status).toBe(1);
      expect(result.stderr).toContain('CUSTOM_DOMAINS');
    },
  );
});
