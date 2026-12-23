import { accessSync, constants, statSync } from 'node:fs';
import { chromium } from 'playwright';
import {
  assertResourcesFree,
  imageLabel,
  run,
  StageError,
  verifyProjectGateway,
} from './docker.mjs';
import { assert, waitForHealth } from './http.mjs';
import { getStageTarget } from './stage-target.mjs';
import {
  createStageInvite,
  getProjectId,
  getSupabaseEnvironment,
} from './supabase.mjs';
import { STUDENT_1_DEMO_PASSWORD } from '../../lib/demo-account-passwords.ts';

const APPLICATION_ORIGIN = 'http://127.0.0.1';
const ACCESS_GATE_COOKIE_NAME = 'access_gate';
const ACTION_HEADER_NAMES = [
  'accept',
  'content-type',
  'next-action',
  'next-router-state-tree',
  'next-url',
  'origin',
  'referer',
  'rsc',
];

const getSetCookieHeaders = (headers) => {
  if (Array.isArray(headers)) {
    return headers
      .filter(({ name }) => name.toLowerCase() === 'set-cookie')
      .map(({ value }) => value);
  }

  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie();
  }

  const value = headers.get('set-cookie');
  return value ? [value] : [];
};

const getSetCookieNames = (headers) =>
  getSetCookieHeaders(headers).map((header) => {
    const separatorIndex = header.indexOf('=');
    return separatorIndex === -1 ? header : header.slice(0, separatorIndex);
  });

const hasSupabaseAuthCookie = (names) =>
  names.some((name) => name.startsWith('sb-'));

const classifyResult = ({
  status,
  redirectTarget,
  setCookieNames,
  markerFound,
}) => ({
  status,
  redirectTarget,
  issuedSupabaseAuthCookie: hasSupabaseAuthCookie(setCookieNames),
  issuedAccessGateCookie: setCookieNames.includes(ACCESS_GATE_COOKIE_NAME),
  markerFound,
});

const normalizeRedirectTarget = (rawTarget) => {
  if (!rawTarget) return;

  return rawTarget.split(';', 1)[0];
};

const getRedirectTarget = (headers) =>
  normalizeRedirectTarget(
    headers.get('x-action-redirect') ?? headers.get('location'),
  );

const recordResult = (results, result) => {
  results.push(result);
  console.log(`EVIDENCE ${JSON.stringify(result)}`);
};

const assertNoCredentialCookieMutation = (result, scenario) => {
  assert(
    !result.issuedSupabaseAuthCookie,
    `${scenario}: the Server Action unexpectedly issued or changed a Supabase authentication cookie.`,
  );
};

const assertInvitationDenial = (result, scenario) => {
  const redirectTarget = result.redirectTarget;
  assert(
    redirectTarget === '/' || redirectTarget?.endsWith('/'),
    `${scenario}: the invitation guard did not redirect the dispatched action to the access gate.`,
  );
  assert(
    !result.markerFound,
    `${scenario}: the action reached its operation-specific result despite a missing or invalid invitation.`,
  );
  assertNoCredentialCookieMutation(result, scenario);
};

const toCookieHeader = (entries) =>
  entries.map(({ name, value }) => `${name}=${value}`).join('; ');

const addGateCookie = async (context, gateCookie) => {
  await context.addCookies([gateCookie]);
};

const clearInvitationCookie = async (context, baseUrl) => {
  const cookies = await context.cookies(baseUrl);
  await context.clearCookies();
  await context.addCookies(
    cookies.filter(({ name }) => name !== ACCESS_GATE_COOKIE_NAME),
  );
};

const waitForActionRequest = (page) =>
  page.waitForRequest(
    (request) =>
      request.method() === 'POST' && Boolean(request.headers()['next-action']),
    { timeout: 10_000 },
  );

const captureAction = async ({ page, name, marker, submit }) => {
  const requestPromise = waitForActionRequest(page);
  await submit();
  const request = await requestPromise;
  const response = await request.response();
  const body = request.postDataBuffer();
  const headers = request.headers();

  assert(response, `${name}: Next.js did not return an action response.`);
  assert(body, `${name}: the form did not produce an action request body.`);
  assert(
    headers['next-action'],
    `${name}: the form request did not carry Next-Action.`,
  );
  await page.getByText(marker, { exact: false }).waitFor();

  const selectedHeaders = Object.fromEntries(
    ACTION_HEADER_NAMES.filter((header) => Boolean(headers[header])).map(
      (header) => [header, headers[header]],
    ),
  );

  return {
    name,
    url: request.url(),
    headers: selectedHeaders,
    body,
    marker,
    validInviteResult: classifyResult({
      status: response.status(),
      redirectTarget: normalizeRedirectTarget(
        (await response.headerValue('x-action-redirect')) ??
          (await response.headerValue('location')) ??
          undefined,
      ),
      setCookieNames: getSetCookieNames(await response.headersArray()),
      markerFound: true,
    }),
  };
};

const replayAction = async ({
  template,
  cookies,
  operationMarker,
  timeoutMs = 10_000,
}) => {
  const headers = new Headers(template.headers);
  const cookieHeader = toCookieHeader(cookies);
  if (cookieHeader) headers.set('cookie', cookieHeader);

  const response = await fetch(template.url, {
    method: 'POST',
    headers,
    body: template.body,
    redirect: 'manual',
    signal: AbortSignal.timeout(timeoutMs),
  });
  const responseBody = await response.text();

  return classifyResult({
    status: response.status,
    redirectTarget: getRedirectTarget(response.headers),
    setCookieNames: getSetCookieNames(response.headers),
    markerFound:
      responseBody.includes(operationMarker) ||
      responseBody.includes(template.marker),
  });
};

const getCookiesForUrl = async (context, baseUrl) => {
  const cookies = await context.cookies(baseUrl);
  return cookies.map(({ name, value }) => ({ name, value }));
};

const captureInvitationGatedActions = async ({ page, baseUrl }) => {
  const actions = {};

  await page.goto(`${baseUrl}/auth/login`);
  await page.locator('#email').fill('not-an-email');
  await page.locator('#password').fill('phase3-invalid');
  await page.locator('form').evaluate((form) => {
    form.noValidate = true;
  });
  actions.signInAction = await captureAction({
    page,
    name: 'signInAction',
    marker: 'Please enter a valid email address',
    submit: () => page.getByRole('button', { name: 'Sign in' }).click(),
  });

  await page.goto(`${baseUrl}/auth/sign-up`);
  await page.locator('#email').fill('not-an-email');
  await page.locator('#password').fill('short');
  await page.locator('#repeat-password').fill('different');
  await page.locator('form').evaluate((form) => {
    form.noValidate = true;
  });
  actions.signUpAction = await captureAction({
    page,
    name: 'signUpAction',
    marker: 'Please enter a valid email address',
    submit: () => page.getByRole('button', { name: 'Sign up' }).click(),
  });

  await page.goto(`${baseUrl}/auth/forgot-password`);
  await page.locator('#email').fill('not-an-email');
  await page.locator('form').evaluate((form) => {
    form.noValidate = true;
  });
  actions.requestPasswordResetAction = await captureAction({
    page,
    name: 'requestPasswordResetAction',
    marker: 'Please enter a valid email address',
    submit: () =>
      page.getByRole('button', { name: 'Send reset email' }).click(),
  });

  await page.goto(`${baseUrl}/auth/update-password`);
  await page.locator('#new-password').fill('Phase3SafeRun**01');
  await page.locator('#confirm-password').fill('Phase3SafeRun**01');
  await page.locator('form').evaluate((form) => {
    form.noValidate = true;
  });
  actions.updatePasswordAction = await captureAction({
    page,
    name: 'updatePasswordAction',
    marker:
      'Your password reset session is invalid or has expired. Request a new reset link.',
    submit: () => page.getByRole('button', { name: 'Update password' }).click(),
  });

  return actions;
};

const testInvitationStates = async ({ actions, validGateCookies }) => {
  const results = [];

  for (const [actionName, template] of Object.entries(actions)) {
    assert(
      template.validInviteResult.markerFound,
      `${actionName}: valid-invite capture did not reach its safe operation result.`,
    );
    assertNoCredentialCookieMutation(
      template.validInviteResult,
      `${actionName} with valid invitation and no authentication`,
    );

    recordResult(results, {
      action: actionName,
      actor: 'valid invitation; no Supabase authentication',
      expected:
        actionName === 'updatePasswordAction'
          ? 'Reject unauthenticated password update before mutation'
          : 'Validate safe form data without authentication side effect',
      actual: template.validInviteResult,
      outcome: 'PASS',
      evidenceType: 'Real local Server Action HTTP dispatch',
    });

    for (const actor of [
      { label: 'no invitation; no Supabase authentication', cookies: [] },
      {
        label: 'tampered invitation; no Supabase authentication',
        cookies: [
          {
            name: ACCESS_GATE_COOKIE_NAME,
            value: `${validGateCookies[0].value.slice(0, 8)}.tampered`,
          },
        ],
      },
    ]) {
      const result = await replayAction({
        template,
        cookies: actor.cookies,
        operationMarker: template.marker,
      });
      assertInvitationDenial(result, `${actionName} with ${actor.label}`);
      recordResult(results, {
        action: actionName,
        actor: actor.label,
        expected: 'Redirect to the access gate before protected operation',
        actual: result,
        outcome: 'PASS',
        evidenceType: 'Real local Server Action HTTP dispatch',
      });
    }
  }

  return results;
};

const testLoginAndLogout = async ({ page, context, baseUrl, gateCookie }) => {
  await page.goto(`${baseUrl}/auth/login`);
  await page.locator('#email').fill('student1@lms.com');
  await page.locator('#password').fill(STUDENT_1_DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(`${baseUrl}/protected`);

  const authenticatedCookies = await getCookiesForUrl(context, baseUrl);
  assert(
    authenticatedCookies.some(({ name }) => name.startsWith('sb-')),
    'Positive sign-in did not establish a Supabase authentication cookie.',
  );

  await clearInvitationCookie(context, baseUrl);
  const signOutRequestPromise = waitForActionRequest(page);
  const signOutNavigation = page.waitForURL(
    (url) => url.pathname !== '/protected',
  );
  await page.getByRole('button', { name: 'Sign out' }).click();
  const signOutRequest = await signOutRequestPromise;
  const signOutResponse = await signOutRequest.response();
  assert(signOutResponse, 'Sign-out did not return a Server Action response.');
  await signOutNavigation;

  const signOutResult = classifyResult({
    status: signOutResponse.status(),
    redirectTarget: normalizeRedirectTarget(
      (await signOutResponse.headerValue('x-action-redirect')) ??
        (await signOutResponse.headerValue('location')) ??
        undefined,
    ),
    setCookieNames: getSetCookieNames(await signOutResponse.headersArray()),
    markerFound: true,
  });
  assert(
    signOutResult.redirectTarget === '/auth/login',
    'Sign-out without an invitation was not dispatched by the action handler.',
  );
  assert(
    (await getCookiesForUrl(context, baseUrl)).every(
      ({ name }) => !name.startsWith('sb-'),
    ),
    'Sign-out did not clear the authenticated Supabase session.',
  );

  await addGateCookie(context, gateCookie);
  const protectedResponse = await context.request.get(`${baseUrl}/protected`, {
    maxRedirects: 0,
  });
  assert(
    protectedResponse.status() === 307,
    'Protected page remained reachable after Server Action sign-out.',
  );

  const signOutBody = signOutRequest.postDataBuffer();
  assert(signOutBody, 'Sign-out form did not produce an action request body.');
  const unauthenticatedNoInvite = await replayAction({
    template: {
      url: signOutRequest.url(),
      headers: Object.fromEntries(
        ACTION_HEADER_NAMES.filter(
          (header) => signOutRequest.headers()[header],
        ).map((header) => [header, signOutRequest.headers()[header]]),
      ),
      body: signOutBody,
      marker: '__no_form_marker__',
    },
    cookies: [],
    operationMarker: '__no_operation_marker__',
  });
  assert(
    unauthenticatedNoInvite.redirectTarget === '/auth/login',
    'Sign-out without invitation or authentication did not dispatch to the action.',
  );
  assertNoCredentialCookieMutation(
    unauthenticatedNoInvite,
    'signOutAction with no invitation and no authentication',
  );

  return [
    {
      action: 'signInAction',
      actor: 'valid invitation; existing synthetic student; unauthenticated',
      expected: 'Authenticate existing synthetic student and redirect',
      actual: {
        protectedPageReached: true,
        issuedSupabaseAuthCookie: true,
      },
      outcome: 'PASS',
      evidenceType: 'Real local Server Action HTTP dispatch',
    },
    {
      action: 'signOutAction',
      actor: 'no invitation; synthetic authenticated student',
      expected: 'Sign out current session and redirect without invitation gate',
      actual: {
        ...signOutResult,
        protectedPageAfterSignOut: protectedResponse.status(),
      },
      outcome: 'PASS',
      evidenceType: 'Real local Server Action HTTP dispatch',
    },
    {
      action: 'signOutAction',
      actor: 'no invitation; no Supabase authentication',
      expected: 'Dispatch sign-out without invitation gate or session creation',
      actual: unauthenticatedNoInvite,
      outcome: 'PASS',
      evidenceType: 'Real local Server Action HTTP dispatch',
    },
  ];
};

const runActionAssessment = async ({ baseUrl, inviteCode }) => {
  const executable = chromium.executablePath();
  try {
    accessSync(executable, constants.X_OK);
    if (!statSync(executable).isFile()) throw new Error();
  } catch {
    throw new StageError('Pinned Playwright Chromium executable unavailable.');
  }

  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ baseURL: baseUrl });
    const unlockResponse = await context.request.post(
      `${baseUrl}/api/access/unlock`,
      {
        data: { code: inviteCode },
        maxRedirects: 0,
      },
    );
    assert(
      unlockResponse.status() === 200,
      `Invite redemption expected 200, actual ${unlockResponse.status()}.`,
    );

    const gateCookies = (await context.cookies(baseUrl)).filter(
      ({ name }) => name === ACCESS_GATE_COOKIE_NAME,
    );
    assert(
      gateCookies.length === 1,
      'Invite redemption did not establish exactly one access-gate cookie.',
    );

    const page = await context.newPage();
    const actions = await captureInvitationGatedActions({ page, baseUrl });
    const invitationResults = await testInvitationStates({
      actions,
      validGateCookies: gateCookies,
    });
    const authenticationResults = await testLoginAndLogout({
      page,
      context,
      baseUrl,
      gateCookie: gateCookies[0],
    });

    return [...invitationResults, ...authenticationResults];
  } finally {
    await browser.close();
  }
};

const main = async () => {
  if (
    process.env.NODE_DEBUG ||
    process.env.DEBUG ||
    process.env.NODE_USE_ENV_PROXY === '1' ||
    [...process.execArgv, process.env.NODE_OPTIONS ?? ''].some((argument) =>
      argument.includes('--use-env-proxy'),
    )
  ) {
    throw new StageError(
      'Disable debug tracing and Node environment-proxy routing.',
    );
  }

  if ((process.env.ACCESS_GATE_DISABLED ?? 'false') !== 'false') {
    throw new StageError('Expected the access gate to be enabled.');
  }

  const {
    containerName,
    imageName,
    hostPort,
    cliVersion,
    dockerHost,
    builder,
  } = getStageTarget();
  const docker = (arguments_, options) =>
    run('docker', ['--host', dockerHost, ...arguments_], options);
  const projectId = getProjectId();
  assert(
    projectId === 'access-control-demo',
    'Unexpected Supabase project ID.',
  );

  const networkName = verifyProjectGateway(projectId, docker);
  const internalSupabaseUrl = `http://supabase_kong_${projectId}:8000`;
  const { externalSupabaseUrl, publishableKey, serviceRoleKey } =
    getSupabaseEnvironment({ cliVersion, dockerHost });

  await assertResourcesFree(containerName, imageName, hostPort, docker);

  const codeSecret = process.env.ACCESS_GATE_CODE_SECRET;
  const cookieSecret = process.env.ACCESS_GATE_COOKIE_SECRET;
  assert(
    Boolean(codeSecret && codeSecret.length >= 32),
    'ACCESS_GATE_CODE_SECRET must be at least 32 characters.',
  );
  assert(
    Boolean(cookieSecret && cookieSecret.length >= 32),
    'ACCESS_GATE_COOKIE_SECRET must be at least 32 characters.',
  );

  let ownedContainerId;
  try {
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
    assert(
      /^sha256:[0-9a-f]{64}$/.test(imageId),
      'Build did not return an immutable image ID.',
    );

    ownedContainerId = docker(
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
          ACCESS_GATE_DISABLED: 'false',
          ACCESS_GATE_CODE_SECRET: codeSecret,
          ACCESS_GATE_COOKIE_SECRET: cookieSecret,
        },
      },
    );
    assert(
      /^[0-9a-f]{64}$/.test(ownedContainerId),
      'Container creation did not return a full ID.',
    );
    docker(['start', ownedContainerId]);

    const baseUrl = `${APPLICATION_ORIGIN}:${hostPort}`;
    await waitForHealth(`${baseUrl}/api/health`);
    const inviteCode = await createStageInvite({
      supabaseUrl: externalSupabaseUrl,
      serviceRoleKey,
      codeSecret,
    });
    const results = await runActionAssessment({ baseUrl, inviteCode });

    console.log(
      JSON.stringify(
        {
          checkpoint: '46dfda57cb40f4d29740b0dc584408f749224665',
          baseUrl,
          containerName,
          imageName,
          results,
          notTested: [
            'Password change with an authenticated synthetic user: owner approval was not provided for password mutation.',
            'Valid password recovery delivery: genuine recovery requests were excluded by scope.',
            'Account creation: new users were excluded by scope.',
          ],
        },
        null,
        2,
      ),
    );
  } finally {
    if (ownedContainerId) {
      docker(['container', 'rm', '--force', '--volumes', ownedContainerId]);
      console.log('PASS owned container cleanup');
    }
  }
};

main().catch((error) => {
  const message =
    error instanceof Error ? error.message : 'Unknown assessment failure.';
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
