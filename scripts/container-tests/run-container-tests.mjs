import { randomBytes } from 'node:crypto';
import { accessSync, constants, statSync } from 'node:fs';
import { chromium } from 'playwright';
import {
  assertResourcesFree,
  imageLabel,
  run,
  StageError,
  verifyProjectGateway,
} from './docker.mjs';
import {
  assert,
  assertJson,
  assertOwnerReadback,
  assertStatus,
  CookieJar,
  waitForHealth,
} from './http.mjs';
import { getStageTarget } from './stage-target.mjs';
import {
  createAuthenticatedCookieJar,
  createStageInvite,
  getProjectId,
  getSupabaseAuthCookieName,
  getSupabaseEnvironment,
} from './supabase.mjs';
import {
  STUDENT_1_DEMO_PASSWORD,
  STUDENT_2_DEMO_PASSWORD,
  ADMIN_DEMO_PASSWORD,
} from '../../lib/demo-account-passwords.ts';

const accessGateDisabled = process.env.ACCESS_GATE_DISABLED ?? 'false';
const accessGateCodeSecret = process.env.ACCESS_GATE_CODE_SECRET;
const accessGateCookieSecret = process.env.ACCESS_GATE_COOKIE_SECRET;

const MINIMUM_SECRET_LENGTH = 32;

const DEMO_ACCOUNTS = {
  student1: {
    email: 'student1@lms.com',
    password: STUDENT_1_DEMO_PASSWORD,
  },

  student2: {
    email: 'student2@lms.com',
    password: STUDENT_2_DEMO_PASSWORD,
  },

  admin: {
    email: 'admin@lms.com',
    password: ADMIN_DEMO_PASSWORD,
  },
};

const requireStageSecret = (name, value) => {
  if (!value || value.length < MINIMUM_SECRET_LENGTH) {
    throw new StageError(
      `${name} must be at least ${MINIMUM_SECRET_LENGTH} characters for container-stage testing.`,
    );
  }

  return value;
};

let stage = 'preflight';
const nextStage = (next) => {
  console.log(`PASS ${stage}`);
  stage = next;
};

const main = async () => {
  if (
    process.env.NODE_DEBUG ||
    process.env.DEBUG ||
    process.env.NODE_USE_ENV_PROXY === '1' ||
    [...process.execArgv, process.env.NODE_OPTIONS ?? ''].some((arg) =>
      arg.includes('--use-env-proxy'),
    )
  ) {
    throw new StageError(
      'Disable debug tracing and Node environment-proxy routing.',
    );
  }
  if (accessGateDisabled !== 'false') {
    throw new StageError('Expected the access gate to be enabled.');
  }
  const stageCodeSecret = requireStageSecret(
    'ACCESS_GATE_CODE_SECRET',
    accessGateCodeSecret,
  );
  const stageCookieSecret = requireStageSecret(
    'ACCESS_GATE_COOKIE_SECRET',
    accessGateCookieSecret,
  );
  try {
    const executable = chromium.executablePath();
    accessSync(executable, constants.X_OK);
    if (!statSync(executable).isFile()) throw new Error();
  } catch {
    throw new StageError('Pinned Playwright Chromium executable unavailable.');
  }
  const {
    containerName,
    imageName,
    hostPort,
    cliVersion,
    dockerHost,
    builder,
  } = getStageTarget();
  const docker = (args, options) =>
    run('docker', ['--host', dockerHost, ...args], options);
  const projectId = getProjectId();
  if (projectId !== 'access-control-demo') {
    throw new StageError('Unexpected Supabase project ID.');
  }

  const kongContainerName = `supabase_kong_${projectId}`;

  const networkName = verifyProjectGateway(projectId, docker);

  const internalSupabaseUrl = `http://${kongContainerName}:8000`;

  const { externalSupabaseUrl, publishableKey, serviceRoleKey } =
    getSupabaseEnvironment({
      cliVersion,
      dockerHost,
    });

  await assertResourcesFree(containerName, imageName, hostPort, docker);
  let ownedId;
  try {
    /*
     * -----------------------------------------------------------------------
     * Production container setup
     * -----------------------------------------------------------------------
     */
    nextStage('image build');
    const imageId = docker([
      'buildx',
      'build',
      '--builder',
      builder,
      '--file',
      'docker/Dockerfile',
      '--platform',
      'linux/amd64',
      '--label',
      imageLabel(imageName),
      '--quiet',
      '.',
    ]);
    if (!/^sha256:[0-9a-f]{64}$/.test(imageId)) {
      throw new StageError('Build did not return an immutable image ID.');
    }

    nextStage('container startup');
    const id = docker(
      [
        'create',
        '--pull=never',
        '--name',
        containerName,
        '--platform',
        'linux/amd64',
        '--network',
        networkName,
        '--publish',
        `127.0.0.1:${hostPort}:3000`,
        '--env',
        'NEXT_SUPABASE_URL',
        '--env',
        'NEXT_SUPABASE_PUBLISHABLE_KEY',
        '--env',
        'ACCESS_GATE_DISABLED',
        '--env',
        'ACCESS_GATE_CODE_SECRET',
        '--env',
        'ACCESS_GATE_COOKIE_SECRET',
        imageId,
      ],
      {
        env: {
          ...process.env,
          NEXT_SUPABASE_URL: internalSupabaseUrl,
          NEXT_SUPABASE_PUBLISHABLE_KEY: publishableKey,
          ACCESS_GATE_DISABLED: accessGateDisabled,
          ACCESS_GATE_CODE_SECRET: stageCodeSecret,
          ACCESS_GATE_COOKIE_SECRET: stageCookieSecret,
        },
      },
    );
    if (!/^[0-9a-f]{64}$/.test(id)) {
      throw new StageError('Container creation did not return a full ID.');
    }
    ownedId = id;
    // Refuse a late tag collision; never overwrite it or run by tag.
    if (docker(['image', 'ls', '--quiet', imageName])) {
      throw new StageError('Dedicated image tag appeared during build.');
    }
    docker(['start', ownedId]);

    const applicationUrl = `http://127.0.0.1:${hostPort}`;

    /*
     * -----------------------------------------------------------------------
     * Infrastructure
     * -----------------------------------------------------------------------
     */
    nextStage('application health');
    await waitForHealth(`${applicationUrl}/api/health`);

    /*
     * Verify that the production application container itself can
     * communicate with Supabase over the Docker network.
     */
    nextStage('Supabase Auth health');
    const authHealth = docker([
      'exec',
      ownedId,
      'node',
      '-e',
      [
        `const url = ${JSON.stringify(
          `${internalSupabaseUrl}/auth/v1/health`,
        )};`,
        'const key = process.env.NEXT_SUPABASE_PUBLISHABLE_KEY;',
        'fetch(url, {',
        '  headers: { apikey: key },',
        '  redirect: "error",',
        '  signal: AbortSignal.timeout(5000),',
        '})',
        '  .then((response) => console.log(response.status))',
        '  .catch(() => {',
        '    process.exit(1);',
        '  });',
      ].join('\n'),
    ]);
    if (!/^\d{3}$/.test(authHealth))
      throw new StageError('Missing Auth health status.');
    const authEvidence = `Supabase Auth health: HTTP GET expected 2xx, actual ${authHealth}.`;
    if (!authHealth.startsWith('2')) throw new StageError(authEvidence);
    console.log(authEvidence);

    /*
     * -----------------------------------------------------------------------
     * Access gate
     * -----------------------------------------------------------------------
     */

    nextStage('access-gate denial');
    await assertStatus('Public entry page', `${applicationUrl}/`, 200);

    await assertStatus(
      'Login without invite',
      `${applicationUrl}/auth/login`,
      307,
    );

    await assertStatus(
      'Consultation list without invite',
      `${applicationUrl}/api/consultations`,
      401,
    );

    /*
     * Confirm an invalid invite reaches the real redemption path
     * and is rejected.
     */
    await assertStatus(
      'Invalid invite',
      `${applicationUrl}/api/access/unlock`,
      401,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code: 'ACD-STAGE-INVALID',
        }),
      },
    );

    /*
     * Create and redeem a real disposable stage invite.
     */
    nextStage('invite creation');
    verifyProjectGateway(projectId, docker);
    const stageInviteCode = await createStageInvite({
      supabaseUrl: externalSupabaseUrl,
      serviceRoleKey,
      codeSecret: stageCodeSecret,
    });
    nextStage('invite redemption');
    const gateCookieJar = new CookieJar();

    const unlockPayload = await assertJson(
      'Valid invite redemption',
      `${applicationUrl}/api/access/unlock`,
      200,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code: stageInviteCode,
        }),
      },
      gateCookieJar,
    );

    assert(
      unlockPayload?.data?.label === 'Container stage integration',
      'Access-gate redemption returned an unexpected invite label.',
    );

    assert(
      Boolean(gateCookieJar.get('access_gate')),
      'Access-gate redemption did not set the access_gate cookie.',
    );

    /*
     * A valid invite grants access to the login experience but
     * does not itself authenticate the user.
     */
    await assertStatus(
      'Invited login page',
      `${applicationUrl}/auth/login`,
      200,
      {},
      gateCookieJar,
    );

    nextStage('browser smoke');
    run(process.execPath, ['scripts/container-tests/browser-smoke.mjs'], {
      env: {
        ...process.env,
        BASE_URL: applicationUrl,
        ACCESS_GATE_COOKIE: gateCookieJar.get('access_gate'),
      },
    });

    nextStage('authentication');
    await assertStatus(
      'Invite without login',
      `${applicationUrl}/protected`,
      307,
      {},
      gateCookieJar,
      20_000,
    );

    /*
     * -----------------------------------------------------------------------
     * Authentication
     * -----------------------------------------------------------------------
     *
     * Supabase is exposed differently to the test runner and
     * application container.
     *
     * Authentication happens against the host-accessible URL,
     * while the cookie name is derived from the URL used by the
     * application server.
     */
    const authCookieName = getSupabaseAuthCookieName(internalSupabaseUrl);

    const authCookieOptions = {
      baseCookieJar: gateCookieJar,
      supabaseUrl: externalSupabaseUrl,
      publishableKey,
      authCookieName,
    };

    const student1CookieJar = await createAuthenticatedCookieJar({
      ...authCookieOptions,
      account: DEMO_ACCOUNTS.student1,
    });

    const student2CookieJar = await createAuthenticatedCookieJar({
      ...authCookieOptions,
      account: DEMO_ACCOUNTS.student2,
    });

    const adminCookieJar = await createAuthenticatedCookieJar({
      ...authCookieOptions,
      account: DEMO_ACCOUNTS.admin,
    });

    /*
     * Verify SSR authentication through the production
     * application.
     */
    await assertStatus(
      'Student protected page',
      `${applicationUrl}/protected`,
      200,
      {},
      student1CookieJar,
    );

    await assertStatus(
      'Admin protected page',
      `${applicationUrl}/protected`,
      200,
      {},
      adminCookieJar,
    );

    /*
     * -----------------------------------------------------------------------
     * Student resource isolation
     * -----------------------------------------------------------------------
     */
    nextStage('student isolation');
    const student1Payload = await assertJson(
      'First student list',
      `${applicationUrl}/api/consultations`,
      200,
      {},
      student1CookieJar,
    );

    const student2Payload = await assertJson(
      'Second student list',
      `${applicationUrl}/api/consultations`,
      200,
      {},
      student2CookieJar,
    );

    assert(
      Array.isArray(student1Payload.data) && student1Payload.data.length >= 2,
      'Student 1 did not receive the expected seeded consultations.',
    );

    assert(
      Array.isArray(student2Payload.data) && student2Payload.data.length >= 2,
      'Student 2 did not receive the expected seeded consultations.',
    );

    const student1UserIds = new Set(
      student1Payload.data.map((consultation) => consultation.student_user_id),
    );

    const student2UserIds = new Set(
      student2Payload.data.map((consultation) => consultation.student_user_id),
    );

    assert(
      student1UserIds.size === 1,
      'Student 1 consultation response was not ownership scoped.',
    );

    assert(
      student2UserIds.size === 1,
      'Student 2 consultation response was not ownership scoped.',
    );

    const [student1UserId] = student1UserIds;

    const [student2UserId] = student2UserIds;

    assert(
      student1UserId !== student2UserId,
      'Seeded student accounts unexpectedly resolved to the same owner.',
    );

    /*
     * -----------------------------------------------------------------------
     * Role boundaries
     * -----------------------------------------------------------------------
     */

    /*
     * Students cannot read the administrator endpoint.
     */
    nextStage('role boundaries');
    await assertStatus(
      'Student denied admin list',
      `${applicationUrl}/api/admin/consultations`,
      403,
      {},
      student1CookieJar,
    );

    /*
     * Administrators cannot use the student consultation
     * endpoint.
     */
    await assertStatus(
      'Admin denied student list',
      `${applicationUrl}/api/consultations`,
      403,
      {},
      adminCookieJar,
    );

    /*
     * Administrator read-only access should include consultations
     * belonging to both seeded students.
     */
    const adminPayload = await assertJson(
      'Admin cross-owner list',
      `${applicationUrl}/api/admin/consultations`,
      200,
      {},
      adminCookieJar,
    );

    const adminOwnerIds = new Set(
      adminPayload.data.map((consultation) => consultation.student_user_id),
    );

    assert(
      adminOwnerIds.has(student1UserId) && adminOwnerIds.has(student2UserId),
      'Administrator response did not include consultations from both students.',
    );

    /*
     * -----------------------------------------------------------------------
     * Cross-student ownership
     * -----------------------------------------------------------------------
     */

    nextStage('cross-student ownership');
    const target = student2Payload.data.find(
      (row) => row.status === 'scheduled',
    );

    assert(
      Boolean(target?.id),
      'Second student has no scheduled consultation for the ownership check.',
    );

    /*
     * Student 1 must not be able to update Student 2's
     * consultation.
     *
     * Returning 404 avoids disclosing that another student's
     * resource exists.
     */
    await assertStatus(
      'Cross-student completion denied',
      `${applicationUrl}/api/consultations/${target.id}`,
      404,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'completed',
        }),
      },
      student1CookieJar,
    );

    const ownerReadback = await assertJson(
      'Owner readback after denied completion',
      `${applicationUrl}/api/consultations`,
      200,
      {},
      student2CookieJar,
    );
    assertOwnerReadback(target, ownerReadback);

    /*
     * -----------------------------------------------------------------------
     * Student consultation lifecycle
     * -----------------------------------------------------------------------
     *
     * Only a representative successful mutation path belongs here.
     * Exhaustive validation and lifecycle edge cases remain in the
     * faster route/unit and database test suites.
     */

    nextStage('consultation lifecycle');
    const createPayload = await assertJson(
      'Student creates consultation',
      `${applicationUrl}/api/consultations`,
      201,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          firstName: 'Container',
          lastName: 'Stage',
          reason: `Container integration ${randomBytes(6).toString('hex')}`,
          scheduledFor: '2030-01-15T10:00:00.000Z',
        }),
      },
      student1CookieJar,
    );

    const createdConsultation = createPayload.data;

    /*
     * Ownership should come from authentication, not caller
     * supplied data.
     */
    assert(
      createdConsultation?.student_user_id === student1UserId,
      'Created consultation was not owned by the authenticated student.',
    );

    assert(
      createdConsultation?.status === 'scheduled',
      'Created consultation did not begin in scheduled status.',
    );

    /*
     * scheduled -> completed
     */
    const completedPayload = await assertJson(
      'Owner completes consultation',
      `${applicationUrl}/api/consultations/${createdConsultation.id}`,
      200,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'completed',
        }),
      },
      student1CookieJar,
    );

    assert(
      completedPayload.data.status === 'completed' &&
        Boolean(completedPayload.data.completed_at),
      'Consultation completion did not persist the expected state.',
    );

    /*
     * completed -> cancelled
     */
    const cancelledPayload = await assertJson(
      'Owner cancels consultation',
      `${applicationUrl}/api/consultations/${createdConsultation.id}`,
      200,
      {
        method: 'DELETE',
      },
      student1CookieJar,
    );

    assert(
      cancelledPayload.data.status === 'cancelled' &&
        Boolean(cancelledPayload.data.cancelled_at),
      'Consultation cancellation did not persist the expected state.',
    );

    /*
     * DELETE remains idempotent for an already cancelled
     * consultation.
     */
    const repeatedCancellationPayload = await assertJson(
      'Owner repeats cancellation',
      `${applicationUrl}/api/consultations/${createdConsultation.id}`,
      200,
      {
        method: 'DELETE',
      },
      student1CookieJar,
    );

    assert(
      repeatedCancellationPayload.data.status === 'cancelled',
      'Repeated consultation cancellation was not idempotent.',
    );

    /*
     * -----------------------------------------------------------------------
     * Cross-role persistence
     * -----------------------------------------------------------------------
     *
     * Read the changed record through the administrator application
     * endpoint rather than querying the database directly with the
     * service role.
     *
     * This keeps the final assertion end-to-end through a second
     * real application path.
     */
    nextStage('administrator readback');
    const adminAfterMutationPayload = await assertJson(
      'Admin reads cancelled consultation',
      `${applicationUrl}/api/admin/consultations`,
      200,
      {},
      adminCookieJar,
    );

    assert(
      adminAfterMutationPayload.data.some(
        (consultation) =>
          consultation.id === createdConsultation.id &&
          consultation.status === 'cancelled',
      ),
      'Administrator did not observe the student mutation through the read-only endpoint.',
    );

    console.log(`PASS ${stage}`);
  } finally {
    if (ownedId) {
      try {
        docker(['rm', '--force', ownedId]);
        console.log('PASS owned container cleanup');
      } catch {
        console.error('FAIL owned container cleanup; manual review required.');
        process.exitCode = 1;
      }
    }
  }
};

try {
  await main();
  if (!process.exitCode) {
    console.log('Container integration stage passed:');
    console.log(
      'Gate, browser, role, ownership, lifecycle and owned-container cleanup checks passed.',
    );
  }
} catch (error) {
  console.error(
    `FAIL ${stage}: ${error instanceof StageError ? error.message : 'Unexpected failure; details withheld.'}`,
  );
  process.exitCode = 1;
}
console.log(`Container integration exit ${process.exitCode ?? 0}.`);
