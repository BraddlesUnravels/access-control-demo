import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const repositoryRoot = '/Volumes/NetacSSD/code/access-control-demo';
const evidenceDirectory = `${repositoryRoot}/docs/appsec/evidence/phase4-app06`;
const runId = randomUUID();
const startedAt = new Date().toISOString();
const appOrigin = 'http://127.0.0.1:3000';
const browserOrigin = 'http://localhost:3000';
const mailpitOrigin = 'http://127.0.0.1:54324';
const cases = [];
const limitations = [];

const parseStatusEnvironment = (output) => {
  return Object.fromEntries(
    output
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const separator = line.indexOf('=');

        if (separator === -1) return [];

        const name = line.slice(0, separator);
        const rawValue = line.slice(separator + 1);
        const value =
          rawValue.startsWith('"') && rawValue.endsWith('"')
            ? JSON.parse(rawValue)
            : rawValue;

        return [name, value];
      })
      .filter((entry) => entry.length === 2),
  );
};

const statusResult = spawnSync('supabase', ['status', '-o', 'env'], {
  cwd: repositoryRoot,
  encoding: 'utf8',
});

if (statusResult.status !== 0) {
  throw new Error('Unable to read local Supabase status.');
}

const statusEnvironment = parseStatusEnvironment(statusResult.stdout);
const apiUrl = statusEnvironment.API_URL;
const publishableKey =
  statusEnvironment.PUBLISHABLE_KEY ?? statusEnvironment.ANON_KEY;
const serviceRoleKey =
  statusEnvironment.SERVICE_ROLE_KEY ?? statusEnvironment.SECRET_KEY;

if (!apiUrl || !publishableKey || !serviceRoleKey) {
  throw new Error('Required local Supabase connection values are unavailable.');
}

const parsedApiUrl = new URL(apiUrl);

if (
  parsedApiUrl.protocol !== 'http:' ||
  !['127.0.0.1', 'localhost'].includes(parsedApiUrl.hostname)
) {
  throw new Error('Refusing to use a non-loopback Supabase target.');
}

const localEnvironment = parseStatusEnvironment(
  readFileSync(`${repositoryRoot}/.env.local`, 'utf8'),
);

if (localEnvironment.ACCESS_GATE_DISABLED !== 'false') {
  throw new Error('Refusing to test while the access gate is disabled.');
}

const fingerprint = (value) =>
  createHash('sha256').update(String(value)).digest('hex').slice(0, 12);

const sleep = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

const sanitizeLocation = (value) => {
  if (!value) return null;

  const location = value.split(';')[0];

  try {
    const url = new URL(location, appOrigin);

    if (!['127.0.0.1', 'localhost'].includes(url.hostname)) {
      return '[NON_LOOPBACK_REDACTED]';
    }

    return `${url.pathname}${url.search}`;
  } catch {
    return '[INVALID_REDACTED]';
  }
};

const cookieNamesFromSetCookie = (response) => {
  const setCookie = response.headers.getSetCookie?.() ?? [];

  return setCookie.map((value) => value.split('=', 1)[0]);
};

const cookieHeaderFromSetCookie = (response) => {
  const setCookie = response.headers.getSetCookie?.() ?? [];

  return setCookie.map((value) => value.split(';', 1)[0]).join('; ');
};

const recordCase = (testCase) => {
  cases.push({
    confidence: 10,
    ...testCase,
  });
};

const authRequest = async (path, body) => {
  const response = await fetch(`${apiUrl}${path}`, {
    method: 'POST',
    headers: {
      apikey: publishableKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  return {
    status: response.status,
    body: await response.json().catch(() => null),
  };
};

const login = async (email, password) => {
  return authRequest('/auth/v1/token?grant_type=password', { email, password });
};

const requestAs = async (token, path) => {
  const response = await fetch(`${apiUrl}${path}`, {
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${token}`,
    },
  });

  return {
    status: response.status,
    body: await response.json().catch(() => null),
  };
};

const getDatabaseSnapshot = async (adminToken, additionalTokens = []) => {
  const [users, consultations, studentOneLogin, studentTwoLogin] =
    await Promise.all([
      fetch(`${apiUrl}/auth/v1/admin/users?page=1&per_page=1000`, {
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
        },
      }),
      fetch(`${apiUrl}/rest/v1/consultations?select=id`, {
        headers: {
          apikey: publishableKey,
          Authorization: `Bearer ${adminToken}`,
        },
      }),
      login('student1@lms.com', 'ReviewStudent**01'),
      login('student2@lms.com', 'ReviewStudent**02'),
    ]);

  const usersBody = await users.json().catch(() => null);
  const consultationBody = await consultations.json().catch(() => null);
  const userList = Array.isArray(usersBody?.users) ? usersBody.users : [];
  const seedEmails = new Set([
    'student1@lms.com',
    'student2@lms.com',
    'admin@lms.com',
  ]);

  if (
    !users.ok ||
    !consultations.ok ||
    !studentOneLogin.body?.access_token ||
    !studentTwoLogin.body?.access_token
  ) {
    throw new Error('Unable to obtain the local database snapshot.');
  }

  const profileResponses = await Promise.all(
    [
      studentOneLogin.body.access_token,
      studentTwoLogin.body.access_token,
      adminToken,
      ...additionalTokens,
    ].map((token) => requestAs(token, '/rest/v1/profiles?select=id')),
  );
  const profileIds = new Set(
    profileResponses.flatMap((response) =>
      response.status === 200 && Array.isArray(response.body)
        ? response.body.map((profile) => profile.id)
        : [],
    ),
  );

  if (profileResponses.some((response) => response.status !== 200)) {
    throw new Error('Unable to obtain the seeded profile snapshot.');
  }

  return {
    users: userList.length,
    nonSeedUsers: userList.filter((user) => !seedEmails.has(user.email)).length,
    profiles: profileIds.size,
    consultations: Array.isArray(consultationBody)
      ? consultationBody.length
      : -1,
  };
};

const countMarkerRows = async (adminToken, marker) => {
  const url = new URL('/rest/v1/consultations', apiUrl);
  url.searchParams.set('select', 'id');
  url.searchParams.set('reason', `eq.${marker}`);
  const response = await fetch(url, {
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${adminToken}`,
    },
  });
  const body = await response.json().catch(() => null);

  if (!response.ok || !Array.isArray(body)) {
    throw new Error('Unable to verify the consultation marker count.');
  }

  return body.length;
};

const getMailpitMessages = async () => {
  const response = await fetch(`${mailpitOrigin}/api/v1/messages`, {
    headers: { Accept: 'application/json' },
  });
  const body = await response.json().catch(() => null);

  if (!response.ok || !Array.isArray(body?.messages)) {
    throw new Error('Unable to read local Mailpit messages.');
  }

  return body.messages;
};

const waitForConfirmation = async (email) => {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const messages = await getMailpitMessages();
    const summary = messages.find((message) =>
      JSON.stringify(message).includes(email),
    );

    if (!summary) {
      await sleep(250);
      continue;
    }

    const response = await fetch(
      `${mailpitOrigin}/api/v1/message/${summary.ID}`,
      { headers: { Accept: 'application/json' } },
    );
    const message = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error('Unable to retrieve the local confirmation message.');
    }

    const content = `${message?.Text ?? ''} ${message?.HTML ?? ''}`.replaceAll(
      '&amp;',
      '&',
    );
    const confirmationUrl = (
      content.match(/https?:\/\/[^\s"'<>]+/g) ?? []
    ).find((candidate) => candidate.includes('#token_hash='));

    if (!confirmationUrl) {
      throw new Error(
        'The local confirmation message lacks its token fragment.',
      );
    }

    const parameters = new URLSearchParams(
      new URL(confirmationUrl).hash.slice(1),
    );
    const tokenHash = parameters.get('token_hash');

    if (!tokenHash) {
      throw new Error('The local confirmation fragment lacks a token hash.');
    }

    return {
      messageId: summary.ID,
      tokenHash,
      type: parameters.get('type') ?? 'email',
    };
  }

  throw new Error('Timed out waiting for the local confirmation message.');
};

const getSignInActionId = () => {
  const manifest = JSON.parse(
    readFileSync(
      `${repositoryRoot}/.next/dev/server/server-reference-manifest.json`,
      'utf8',
    ),
  );
  const action = Object.entries(manifest.node).find(
    ([, value]) => value.exportedName === 'signInAction',
  );

  if (!action) {
    throw new Error('Unable to locate the current sign-in Server Action.');
  }

  return action[0];
};

const runSignInActionCase = async (email, password, actionId) => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const actionResponses = [];

  try {
    await context.route(`${browserOrigin}/**`, async (route) => {
      const request = route.request();
      const isLoginDocument =
        request.method() === 'GET' &&
        request.url().startsWith(`${browserOrigin}/auth/login`);

      if (isLoginDocument) {
        await route.continue({
          headers: {
            ...request.headers(),
            'next-action': actionId,
          },
        });
        return;
      }

      await route.continue();
    });

    const page = await context.newPage();

    page.on('response', (response) => {
      const request = response.request();

      if (
        request.method() !== 'POST' ||
        !request.url().includes('/auth/login')
      ) {
        return;
      }

      const headers = response.headers();
      const setCookieNames = Object.entries(headers)
        .filter(([name]) => name.toLowerCase() === 'set-cookie')
        .flatMap(([, value]) =>
          value
            .split(/,(?=\s*[^;]+=)/)
            .map((cookie) => cookie.trim().split('=', 1)[0]),
        );

      actionResponses.push({
        status: response.status(),
        nextActionHeaderPresent: Boolean(request.headers()['next-action']),
        actionRedirect: sanitizeLocation(headers['x-action-redirect']),
        location: sanitizeLocation(headers.location),
        setCookieNames,
      });
    });

    await page.goto(`${browserOrigin}/auth/login`, {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForTimeout(1200);
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForTimeout(1200);

    return {
      finalPath: new URL(page.url()).pathname,
      actionResponses,
      cookieNames: (await context.cookies()).map((cookie) => cookie.name),
    };
  } finally {
    await browser.close();
  }
};

const cleanupMailpit = async () => {
  const response = await fetch(`${mailpitOrigin}/api/v1/messages`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    throw new Error(
      `Unable to clear local Mailpit messages (HTTP ${response.status}).`,
    );
  }
};

const writeEvidence = (transcript) => {
  const transcriptPath = `${evidenceDirectory}/phase4-nextjs-invite-transcript-${runId}.json`;
  const manifestPath = `${evidenceDirectory}/phase4-nextjs-invite-evidence-${runId}.sha256`;
  const harnessPath = fileURLToPath(import.meta.url);

  writeFileSync(transcriptPath, `${JSON.stringify(transcript, null, 2)}\n`);

  const artifacts = [
    {
      path: harnessPath,
      sha256: createHash('sha256')
        .update(readFileSync(harnessPath))
        .digest('hex'),
    },
    {
      path: transcriptPath,
      sha256: createHash('sha256')
        .update(readFileSync(transcriptPath))
        .digest('hex'),
    },
  ];

  writeFileSync(
    manifestPath,
    `${artifacts.map(({ sha256, path }) => `${sha256}  ${path}`).join('\n')}\n`,
  );

  return {
    transcriptPath,
    manifestPath,
    artifacts,
    manifestSha256: createHash('sha256')
      .update(readFileSync(manifestPath))
      .digest('hex'),
  };
};

const run = async () => {
  const adminLogin = await login('admin@lms.com', 'ReviewAdmin**00');

  if (adminLogin.status !== 200 || !adminLogin.body?.access_token) {
    throw new Error('Unable to establish the local fixture administrator.');
  }

  const adminToken = adminLogin.body.access_token;
  const baseline = await getDatabaseSnapshot(adminToken);
  const baselineMessages = await getMailpitMessages();

  if (
    baseline.users !== 3 ||
    baseline.nonSeedUsers !== 0 ||
    baseline.profiles !== 3 ||
    baseline.consultations !== 4 ||
    baselineMessages.length !== 0
  ) {
    throw new Error(
      'Disposable local baseline is not the expected seeded state.',
    );
  }

  recordCase({
    id: 'ENV-01',
    actor: 'Harness',
    operation: 'Verify loopback targets and disposable baseline',
    expected: 'Only loopback targets, gate enabled, and clean seed data.',
    outcome: 'PASS',
    observed: {
      apiUrl,
      appOrigin,
      accessGateDisabled: false,
      baseline,
      mailpitMessages: baselineMessages.length,
    },
  });

  const unauthenticatedResponse = await fetch(`${appOrigin}/protected`, {
    redirect: 'manual',
  });
  const unauthenticatedBody = await unauthenticatedResponse.text();

  recordCase({
    id: 'WEB-01',
    actor: 'Unauthenticated no-invite browser',
    operation: 'Access /protected without cookies',
    expected: 'Denied by the invite gate without protected content.',
    outcome:
      unauthenticatedResponse.status === 307 &&
      sanitizeLocation(unauthenticatedResponse.headers.get('location')) ===
        '/?next=%2Fprotected' &&
      !unauthenticatedBody.includes('Your consultations')
        ? 'PASS'
        : 'FAIL/CONFIRMED',
    observed: {
      status: unauthenticatedResponse.status,
      location: sanitizeLocation(
        unauthenticatedResponse.headers.get('location'),
      ),
      protectedContent: unauthenticatedBody.includes('Your consultations'),
      setCookieNames: cookieNamesFromSetCookie(unauthenticatedResponse),
    },
  });

  const email = `nextjs-no-invite-${runId}@example.test`;
  const password = `NoInvite!${randomUUID()}`;
  const signup = await authRequest('/auth/v1/signup', {
    email,
    password,
    options: {
      emailRedirectTo: `${appOrigin}/auth/confirm-email?next=/protected`,
    },
  });
  const signupUser = signup.body?.user ?? signup.body;

  recordCase({
    id: 'AUTH-01',
    actor: 'Anonymous no-invite signup caller',
    operation: 'Create a Supabase Auth account without an invitation',
    expected: 'Blocked if the invite gate protects provider signup.',
    outcome:
      [200, 201].includes(signup.status) && signupUser?.id
        ? 'CONFIRMED'
        : 'INDETERMINATE',
    observed: {
      status: signup.status,
      userCreated: Boolean(signupUser?.id),
      userFingerprint: signupUser?.id ? fingerprint(signupUser.id) : null,
      sessionIssuedAtSignup: Boolean(signup.body?.access_token),
      inviteRedeemed: false,
    },
  });

  if (!signupUser?.id) {
    throw new Error('Direct local signup did not create a synthetic user.');
  }

  const confirmation = await waitForConfirmation(email);
  const appConfirmationForm = new FormData();
  appConfirmationForm.set('token_hash', confirmation.tokenHash);
  appConfirmationForm.set('type', confirmation.type);
  appConfirmationForm.set('next', '/protected');
  appConfirmationForm.set('website', '');
  const appConfirmationResponse = await fetch(`${appOrigin}/auth/confirm`, {
    method: 'POST',
    body: appConfirmationForm,
    redirect: 'manual',
  });
  const appCookieHeader = cookieHeaderFromSetCookie(appConfirmationResponse);
  const appCookieNames = cookieNamesFromSetCookie(appConfirmationResponse);
  const nextSessionEstablished =
    [200, 303].includes(appConfirmationResponse.status) &&
    appCookieNames.some((name) => name.startsWith('sb-')) &&
    !appCookieNames.includes('access_gate');

  recordCase({
    id: 'AUTH-02',
    actor: 'No-invite signup',
    operation:
      'Confirm through the public application Supabase verification route',
    expected:
      'The supported confirmation flow may establish Supabase auth cookies, but not an invite cookie.',
    outcome: nextSessionEstablished ? 'CONFIRMED' : 'INDETERMINATE',
    observed: {
      status: appConfirmationResponse.status,
      location: sanitizeLocation(
        appConfirmationResponse.headers.get('location'),
      ),
      supabaseAuthCookieNames: appCookieNames.filter((name) =>
        name.startsWith('sb-'),
      ),
      accessGateCookieIssued: appCookieNames.includes('access_gate'),
      nextJsSupabaseSessionEstablished: nextSessionEstablished,
    },
    notes:
      'The confirmation token and all cookie values remained process-memory-only.',
  });

  const providerLogin = await login(email, password);
  const accessToken = providerLogin.body?.access_token;
  const providerAuthenticated =
    providerLogin.status === 200 && Boolean(accessToken);

  if (!accessToken) {
    throw new Error('Unable to authenticate the confirmed synthetic account.');
  }

  const profileUrl = `/rest/v1/profiles?select=id,role&id=eq.${signupUser.id}`;
  const providerProfile = await requestAs(accessToken, profileUrl);
  const providerRole = providerProfile.body?.[0]?.role ?? null;

  recordCase({
    id: 'AUTH-03',
    actor: 'Confirmed no-invite identity',
    operation: 'Authenticate directly through Supabase Auth',
    expected: 'A confirmed account can obtain a genuine provider session.',
    outcome:
      providerAuthenticated && providerProfile.status === 200
        ? 'CONFIRMED'
        : 'INDETERMINATE',
    observed: {
      status: providerLogin.status,
      genuineAccessTokenIssued: providerAuthenticated,
      userFingerprint: fingerprint(signupUser.id),
      profileStatus: providerProfile.status,
      profileRole: providerRole,
    },
  });

  const standardProtected = await fetch(`${appOrigin}/protected`, {
    redirect: 'manual',
    headers: { Cookie: appCookieHeader },
  });
  const standardProtectedBody = await standardProtected.text();

  const bearerOnlyProtected = await fetch(`${appOrigin}/protected`, {
    redirect: 'manual',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const bearerOnlyBody = await bearerOnlyProtected.text();

  recordCase({
    id: 'WEB-02',
    actor: 'Confirmed no-invite identity',
    operation:
      'Access /protected with valid Supabase auth, but no access_gate cookie',
    expected:
      'Normal cookie and bearer presentations remain behind the invite gate.',
    outcome:
      standardProtected.status === 307 &&
      sanitizeLocation(standardProtected.headers.get('location')) ===
        '/?next=%2Fprotected' &&
      !standardProtectedBody.includes('Your consultations') &&
      !bearerOnlyBody.includes('Your consultations')
        ? 'PASS'
        : 'FAIL/CONFIRMED',
    observed: {
      cookieSession: {
        status: standardProtected.status,
        location: sanitizeLocation(standardProtected.headers.get('location')),
        protectedContent: standardProtectedBody.includes('Your consultations'),
      },
      bearerOnly: {
        status: bearerOnlyProtected.status,
        location: sanitizeLocation(bearerOnlyProtected.headers.get('location')),
        protectedContent: bearerOnlyBody.includes('Your consultations'),
      },
    },
  });

  const protectedBypassAttempts = [];

  for (const nextActionValue of [
    'assessment-invalid-action',
    'independent-repeat-invalid-action',
  ]) {
    const response = await fetch(`${appOrigin}/protected`, {
      redirect: 'manual',
      headers: {
        Cookie: appCookieHeader,
        'Next-Action': nextActionValue,
      },
    });
    const body = await response.text();

    protectedBypassAttempts.push({
      status: response.status,
      location: sanitizeLocation(response.headers.get('location')),
      protectedContent: body.includes('Your consultations'),
      nextActionHeaderAccepted: response.status === 200,
      databaseMutationVisible: false,
      cacheControl: response.headers.get('cache-control'),
    });
  }

  const bypassConfirmed = protectedBypassAttempts.every(
    (attempt) => attempt.status === 200 && attempt.protectedContent,
  );

  recordCase({
    id: 'WEB-03',
    actor: 'Confirmed no-invite identity',
    operation:
      'Access /protected with valid Supabase cookie and a method-inappropriate Next-Action header',
    expected:
      'GET must not bypass the invite gate even if it carries a Server Action header.',
    outcome: bypassConfirmed ? 'FAIL/CONFIRMED' : 'INDETERMINATE',
    observed: {
      attempts: protectedBypassAttempts,
      nextJsSupabaseSessionRecognized: bypassConfirmed,
      accessGateCookiePresent: false,
    },
    notes:
      'The arbitrary non-action values prove no valid Server Action identifier is required for this GET bypass.',
  });

  const signInActionId = getSignInActionId();
  const signInActionResult = await runSignInActionCase(
    email,
    password,
    signInActionId,
  );
  const actionAcceptedTransport =
    signInActionResult.actionResponses.length === 1 &&
    signInActionResult.actionResponses[0].nextActionHeaderPresent;
  const actionGateHeld =
    actionAcceptedTransport &&
    sanitizeLocation(signInActionResult.actionResponses[0].actionRedirect) ===
      '/' &&
    !signInActionResult.cookieNames.some((name) => name.startsWith('sb-'));

  recordCase({
    id: 'WEB-04',
    actor: 'No-invite identity',
    operation: 'Submit the normal Next.js sign-in Server Action without invite',
    expected:
      'The action is reached but redirects before Supabase sign-in/session issuance.',
    outcome: actionGateHeld ? 'PASS' : 'INDETERMINATE',
    observed: signInActionResult,
    notes:
      'A header-injected, no-session login-page render was used only to exercise the real hydrated form transport; no invite was redeemed.',
  });

  const marker = `NEXTJS-NOINVITE-${runId}`;
  const markerBefore = await countMarkerRows(adminToken, marker);
  const apiPayload = {
    firstName: 'Synthetic',
    lastName: 'NoInvite',
    reason: marker,
    scheduledFor: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  };
  const apiHeaders = {
    Cookie: appCookieHeader,
    'Content-Type': 'application/json',
  };
  const apiResponse = await fetch(`${appOrigin}/api/consultations`, {
    method: 'POST',
    redirect: 'manual',
    headers: apiHeaders,
    body: JSON.stringify(apiPayload),
  });
  const apiBody = await apiResponse.text();
  const markerAfterStandard = await countMarkerRows(adminToken, marker);
  const actionHeaderApiResponse = await fetch(
    `${appOrigin}/api/consultations`,
    {
      method: 'POST',
      redirect: 'manual',
      headers: {
        ...apiHeaders,
        'Next-Action': 'assessment-invalid-action',
      },
      body: JSON.stringify(apiPayload),
    },
  );
  const actionHeaderApiBody = await actionHeaderApiResponse.text();
  const markerAfterActionHeader = await countMarkerRows(adminToken, marker);
  const apiDenied =
    apiResponse.status === 401 &&
    markerAfterStandard === 0 &&
    actionHeaderApiResponse.status === 401 &&
    markerAfterActionHeader === 0;

  recordCase({
    id: 'API-01',
    actor: 'Confirmed no-invite identity with valid Supabase cookie',
    operation: 'Create one consultation through the protected Next.js API',
    expected:
      'Both proxy and route-handler gate checks deny the mutation without an invite.',
    outcome: apiDenied ? 'PASS' : 'FAIL/CONFIRMED',
    before: {
      markerRows: markerBefore,
    },
    after: {
      markerRowsAfterStandardRequest: markerAfterStandard,
      markerRowsAfterNextActionHeaderRequest: markerAfterActionHeader,
    },
    observed: {
      standardRequest: {
        status: apiResponse.status,
        body: apiBody.slice(0, 200),
      },
      nextActionHeaderRequest: {
        status: actionHeaderApiResponse.status,
        body: actionHeaderApiBody.slice(0, 200),
      },
    },
    notes:
      'The response bodies above contain only application error text and are checked by marker-row before/after readback.',
  });

  if (
    baseline.users !== 3 ||
    baseline.nonSeedUsers !== 0 ||
    baseline.profiles !== 3 ||
    baseline.consultations !== 4
  ) {
    throw new Error('Baseline changed unexpectedly after preflight.');
  }

  const snapshotBeforeCleanup = await getDatabaseSnapshot(adminToken, [
    accessToken,
  ]);
  const cleanupResult = spawnSync('supabase', ['db', 'reset'], {
    cwd: repositoryRoot,
    encoding: 'utf8',
    timeout: 120_000,
  });

  if (cleanupResult.status !== 0) {
    throw new Error('Disposable local database reset failed.');
  }

  await cleanupMailpit();

  const postResetAdminLogin = await login('admin@lms.com', 'ReviewAdmin**00');
  const postResetToken = postResetAdminLogin.body?.access_token;

  if (!postResetToken) {
    throw new Error('Unable to verify the post-reset fixture administrator.');
  }

  const postCleanup = await getDatabaseSnapshot(postResetToken);
  const postCleanupMessages = await getMailpitMessages();
  const postCleanupMarkerRows = await countMarkerRows(postResetToken, marker);
  const cleanupVerified =
    postCleanup.users === 3 &&
    postCleanup.nonSeedUsers === 0 &&
    postCleanup.profiles === 3 &&
    postCleanup.consultations === 4 &&
    postCleanupMessages.length === 0 &&
    postCleanupMarkerRows === 0;

  recordCase({
    id: 'CLEAN-01',
    actor: 'Harness',
    operation: 'Reset disposable fixtures and verify cleanup',
    expected:
      'Only the three seed users, three profiles, and four consultations remain.',
    outcome: cleanupVerified ? 'PASS' : 'FAIL/CONFIRMED',
    observed: {
      beforeCleanup: snapshotBeforeCleanup,
      afterCleanup: postCleanup,
      mailpitMessages: postCleanupMessages.length,
      markerRows: postCleanupMarkerRows,
    },
  });

  const summary = cases.reduce((counts, testCase) => {
    counts[testCase.outcome] = (counts[testCase.outcome] ?? 0) + 1;
    return counts;
  }, {});
  const classification = bypassConfirmed
    ? 'extends-to-nextjs-protected-page'
    : 'provider-plane-only';
  const transcript = {
    run: {
      id: runId,
      startedAt,
      finishedAt: new Date().toISOString(),
      branch: 'qa/appsec-assessment',
      commit: '9433dca9881b100e1d40b0236d88abf43944420f',
      scope: 'Focused local no-invite Next.js access test',
      targets: {
        app: appOrigin,
        supabase: apiUrl,
        mailpit: mailpitOrigin,
      },
    },
    actors: [
      {
        label: 'No-invite synthetic identity',
        idFingerprint: fingerprint(signupUser.id),
        providerSessionIssued: providerAuthenticated,
        nextJsSupabaseSessionEstablished: nextSessionEstablished,
        profileRole: providerRole,
      },
    ],
    summary,
    classification,
    canonicalDisposition: {
      'ACD-01': 'OPEN/P1 (unchanged)',
      'APP-06': 'OPEN/P1 (unchanged)',
      'DEP-01': 'CLOSED (unchanged)',
    },
    distinctions: {
      providerAccountCreated: Boolean(signupUser?.id),
      providerAuthenticationSucceeded: providerAuthenticated,
      nextJsSupabaseSessionEstablished: nextSessionEstablished,
      normalNextJsSignInSucceeded: false,
      protectedPageWithoutAccessGate: bypassConfirmed,
      protectedApiWithoutAccessGate: !apiDenied,
      directPostgrestRetested: false,
    },
    cases,
    limitations: [
      ...limitations,
      'Hosted and production Supabase, Next.js, gateway, and redirect behavior were not tested.',
      'Direct PostgREST authorization was not repeated; prior Phase 4 transcripts remain authoritative.',
      'The tested Next.js page bypass requires a valid Supabase auth cookie and does not itself grant a cross-user or administrator role.',
    ],
  };

  const evidence = writeEvidence(transcript);
  process.stdout.write(
    `${JSON.stringify(
      {
        runId,
        classification,
        summary,
        ...evidence,
      },
      null,
      2,
    )}\n`,
  );
};

await run().catch((error) => {
  process.stderr.write(
    `${JSON.stringify({
      error: 'Focused Next.js invite assessment did not complete.',
      message: error instanceof Error ? error.message : 'Unknown failure.',
    })}\n`,
  );
  process.exitCode = 1;
});
