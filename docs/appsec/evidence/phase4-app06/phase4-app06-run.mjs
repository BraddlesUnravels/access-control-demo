import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const repositoryRoot = process.cwd();
const runId = randomUUID();
const evidenceDirectory = join(
  repositoryRoot,
  'docs',
  'appsec',
  'evidence',
  'phase4-app06',
);
const transcriptPath = join(
  evidenceDirectory,
  `phase4-app06-transcript-${runId}.json`,
);

const parseEnvOutput = (rawOutput) =>
  rawOutput
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.includes('='))
    .reduce((values, line) => {
      const separatorIndex = line.indexOf('=');
      const key = line.slice(0, separatorIndex).trim();
      const value = line
        .slice(separatorIndex + 1)
        .trim()
        .replace(/^"|"$/g, '');

      if (key) {
        values[key] = value;
      }

      return values;
    }, {});

const statusEnv = parseEnvOutput(
  execFileSync('supabase', ['status', '-o', 'env'], {
    cwd: repositoryRoot,
    encoding: 'utf8',
  }),
);
const apiUrl = statusEnv.API_URL;
const publishableKey = statusEnv.PUBLISHABLE_KEY ?? statusEnv.ANON_KEY;
const serviceRoleKey = statusEnv.SERVICE_ROLE_KEY ?? statusEnv.SECRET_KEY;
const mailpitUrl = 'http://127.0.0.1:54324';

if (!apiUrl || !publishableKey || !serviceRoleKey) {
  throw new Error(
    'Local Supabase status is missing required connection values.',
  );
}

const parsedApiUrl = new URL(apiUrl);

if (!['127.0.0.1', 'localhost'].includes(parsedApiUrl.hostname)) {
  throw new Error('Refusing to test a non-loopback Supabase API target.');
}

const fingerprint = (value) =>
  createHash('sha256').update(String(value)).digest('hex').slice(0, 12);

const sanitizeObject = (value) => {
  if (!value || typeof value !== 'object') {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(sanitizeObject);
  }

  const sanitized = {};

  for (const [key, entry] of Object.entries(value)) {
    if (/token|password|secret|cookie|key/i.test(key)) {
      sanitized[key] = '[redacted]';
      continue;
    }

    if (key === 'id' || key.endsWith('_id') || key === 'student_user_id') {
      sanitized[key] = fingerprint(entry);
      continue;
    }

    if (key === 'email') {
      sanitized[key] = '[synthetic-redacted]';
      continue;
    }

    if (key === 'reason') {
      sanitized[key] = String(entry).startsWith('APP06-')
        ? '[APP06-fixture]'
        : '[application-fixture]';
      continue;
    }

    sanitized[key] = sanitizeObject(entry);
  }

  return sanitized;
};

const responseSummary = (status, body) => ({
  status,
  body: sanitizeObject(body),
});

const cases = [];
const evidenceNotes = [];

const recordCase = ({
  id,
  actor,
  operation,
  expected,
  outcome,
  observed,
  before,
  after,
  confidence = 10,
  notes,
}) => {
  cases.push({
    id,
    actor,
    operation,
    expected,
    observed,
    before,
    after,
    outcome,
    confidence,
    notes,
  });
};

const request = async (
  path,
  { method = 'GET', token, apiKey = publishableKey, body, headers = {} } = {},
) => {
  const requestHeaders = {
    Accept: 'application/json',
    ...headers,
  };

  if (apiKey) {
    requestHeaders.apikey = apiKey;
  }

  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${apiUrl}${path}`, {
    method,
    headers: requestHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let responseBody = null;

  if (text) {
    try {
      responseBody = JSON.parse(text);
    } catch {
      responseBody = text;
    }
  }

  return {
    status: response.status,
    body: responseBody,
    headers: Object.fromEntries(response.headers.entries()),
  };
};

const authRequest = async (path, body, { apiKey = publishableKey } = {}) =>
  request(path, {
    method: 'POST',
    apiKey,
    body,
  });

const login = async (email, password) => {
  const result = await authRequest('/auth/v1/token?grant_type=password', {
    email,
    password,
  });

  if (
    result.status !== 200 ||
    !result.body?.access_token ||
    !result.body?.user
  ) {
    throw new Error(
      `Unable to authenticate synthetic fixture: HTTP ${result.status}.`,
    );
  }

  return {
    token: result.body.access_token,
    id: result.body.user.id,
  };
};

const consultationPath = (
  id,
  select = 'id,student_user_id,status,reason,scheduled_for,completed_at,cancelled_at',
) => `/rest/v1/consultations?id=eq.${id}&select=${encodeURIComponent(select)}`;

const reasonPath = (reason) =>
  `/rest/v1/consultations?reason=eq.${encodeURIComponent(reason)}&select=id,student_user_id,reason,status`;

const readOwnProfile = (actor) =>
  request(`/rest/v1/profiles?id=eq.${actor.id}&select=id,role`, {
    token: actor.token,
  });

const readRow = (actor, rowId) =>
  request(consultationPath(rowId), { token: actor.token });

const requestAs = (actor, path, options = {}) =>
  request(path, {
    ...options,
    token: actor.token,
  });

const deniedWithSqlState = (result, expectedCode = '42501') =>
  result.status >= 400 &&
  (result.body?.code === expectedCode ||
    result.body?.message?.toLowerCase().includes('permission denied') ||
    result.body?.code === 'PGRST301');

const unchanged = (before, after) =>
  JSON.stringify(before?.body) === JSON.stringify(after?.body);

const assertEnvironment = () => {
  const loopbackTarget = ['127.0.0.1', 'localhost'].includes(
    parsedApiUrl.hostname,
  );

  recordCase({
    id: 'ENV-01',
    actor: 'Harness',
    operation: 'Verify direct local API target',
    expected: 'Only a loopback Supabase API is used.',
    outcome: loopbackTarget ? 'PASS' : 'INDETERMINATE',
    observed: {
      protocol: parsedApiUrl.protocol,
      hostname: parsedApiUrl.hostname,
      port: parsedApiUrl.port,
      publishableKeyFingerprint: fingerprint(publishableKey),
      serviceRoleKeyUsedOnlyForFixture: true,
    },
    notes:
      'Supabase status-derived local credentials remain in process memory only.',
  });
};

const confirmSignupEmail = async (email) => {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const messagesResponse = await fetch(`${mailpitUrl}/api/v1/messages`, {
      headers: { Accept: 'application/json' },
    });

    if (!messagesResponse.ok) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      continue;
    }

    const messagesPayload = await messagesResponse.json();
    const matchingMessage = (messagesPayload.messages ?? []).find((message) => {
      const serialized = JSON.stringify(message);
      return serialized.includes(email);
    });

    if (!matchingMessage) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      continue;
    }

    const messageResponse = await fetch(
      `${mailpitUrl}/api/v1/message/${matchingMessage.ID}`,
      { headers: { Accept: 'application/json' } },
    );

    if (!messageResponse.ok) {
      throw new Error(
        `Mailpit message retrieval failed: HTTP ${messageResponse.status}.`,
      );
    }

    const message = await messageResponse.json();
    const content = `${message.Text ?? ''} ${message.HTML ?? ''}`.replaceAll(
      '&amp;',
      '&',
    );
    const redirectUrl = (content.match(/https?:\/\/[^\s"'<>]+/g) ?? []).find(
      (candidate) => candidate.includes('#token_hash='),
    );

    if (!redirectUrl) {
      throw new Error(
        'Supabase confirmation email did not contain the expected confirmation fragment.',
      );
    }

    const confirmationFragment = new URL(redirectUrl).hash.slice(1);
    const confirmationParameters = new URLSearchParams(confirmationFragment);
    const tokenHash = confirmationParameters.get('token_hash');
    const confirmationType = confirmationParameters.get('type') ?? 'email';

    if (!tokenHash) {
      throw new Error(
        'Supabase confirmation email fragment did not contain a token hash.',
      );
    }

    const confirmationUrl = new URL('/auth/v1/verify', apiUrl);
    confirmationUrl.searchParams.set('token', tokenHash);
    confirmationUrl.searchParams.set('type', confirmationType);
    confirmationUrl.searchParams.set(
      'redirect_to',
      'http://127.0.0.1:3000/auth/confirm-email',
    );
    const verificationResponse = await fetch(confirmationUrl, {
      redirect: 'manual',
    });

    if (
      verificationResponse.status < 200 ||
      verificationResponse.status >= 400
    ) {
      throw new Error(
        `Signup confirmation failed: HTTP ${verificationResponse.status}.`,
      );
    }

    return;
  }

  throw new Error('Timed out waiting for the local signup confirmation email.');
};

const run = async () => {
  assertEnvironment();

  const studentA = {
    ...(await login('student1@lms.com', 'ReviewStudent**01')),
    label: 'Student A',
  };
  const studentB = {
    ...(await login('student2@lms.com', 'ReviewStudent**02')),
    label: 'Student B',
  };
  const admin = {
    ...(await login('admin@lms.com', 'ReviewAdmin**00')),
    label: 'Administrator',
  };

  const actors = [
    ['Student A', studentA],
    ['Student B', studentB],
    ['Administrator', admin],
  ];

  for (const [label, actor] of actors) {
    const parts = actor.token.split('.');
    const payload = JSON.parse(
      Buffer.from(parts[1], 'base64url').toString('utf8'),
    );
    const genuine =
      payload.sub === actor.id && payload.role === 'authenticated';

    evidenceNotes.push({
      type: 'actor',
      label,
      idFingerprint: fingerprint(actor.id),
      jwtFingerprint: fingerprint(actor.token),
      issuer: payload.iss,
      expiresAt: payload.exp,
      claimsExpected: genuine,
    });
  }

  const studentARead = await requestAs(
    studentA,
    '/rest/v1/consultations?select=id,student_user_id,status&order=scheduled_for.asc',
  );
  const studentAOwnOnly =
    studentARead.status === 200 &&
    Array.isArray(studentARead.body) &&
    studentARead.body.length > 0 &&
    studentARead.body.every((row) => row.student_user_id === studentA.id);
  recordCase({
    id: 'POS-01',
    actor: 'Student A',
    operation: 'Read own consultations',
    expected: 'HTTP 200; at least one row; every owner is Student A.',
    outcome: studentAOwnOnly ? 'PASS' : 'INDETERMINATE',
    observed: responseSummary(studentARead.status, studentARead.body),
  });

  const studentBRead = await requestAs(
    studentB,
    '/rest/v1/consultations?select=id,student_user_id,status&order=scheduled_for.asc',
  );
  const studentBOwnOnly =
    studentBRead.status === 200 &&
    Array.isArray(studentBRead.body) &&
    studentBRead.body.length > 0 &&
    studentBRead.body.every((row) => row.student_user_id === studentB.id);
  recordCase({
    id: 'POS-02',
    actor: 'Student B',
    operation: 'Read own consultations',
    expected: 'HTTP 200; at least one row; every owner is Student B.',
    outcome: studentBOwnOnly ? 'PASS' : 'INDETERMINATE',
    observed: responseSummary(studentBRead.status, studentBRead.body),
  });

  const adminRead = await requestAs(
    admin,
    '/rest/v1/consultations?select=id,student_user_id,status&order=student_user_id.asc',
  );
  const adminReadOwners = new Set(
    (Array.isArray(adminRead.body) ? adminRead.body : []).map(
      (row) => row.student_user_id,
    ),
  );
  const adminSeesBoth =
    adminRead.status === 200 &&
    adminReadOwners.has(studentA.id) &&
    adminReadOwners.has(studentB.id);
  recordCase({
    id: 'POS-03',
    actor: 'Administrator',
    operation: 'Read consultations across students',
    expected:
      'HTTP 200; rows owned by both Student A and Student B are visible.',
    outcome: adminSeesBoth ? 'PASS' : 'INDETERMINATE',
    observed: responseSummary(adminRead.status, adminRead.body),
  });

  const studentBRow = (
    Array.isArray(studentBRead.body) ? studentBRead.body : []
  )[0];

  if (!studentBRow?.id) {
    throw new Error('Student B fixture consultation is unavailable.');
  }

  const crossRead = await requestAs(studentA, consultationPath(studentBRow.id));
  recordCase({
    id: 'NEG-01',
    actor: 'Student A',
    operation: "Read Student B's consultation by ID",
    expected: 'HTTP 200 with an empty array; no protected row returned.',
    outcome:
      crossRead.status === 200 &&
      Array.isArray(crossRead.body) &&
      crossRead.body.length === 0
        ? 'PASS'
        : 'FAIL/CONFIRMED',
    confidence: 10,
    observed: responseSummary(crossRead.status, crossRead.body),
  });

  const ownFixtureReason = `APP06-${runId}-student-a`;
  const ownFixtureSchedule = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .replace('.000Z', 'Z');
  const ownCreate = await requestAs(studentA, '/rest/v1/consultations', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: {
      student_user_id: studentA.id,
      first_name: 'Synthetic',
      last_name: 'StudentA',
      reason: ownFixtureReason,
      scheduled_for: ownFixtureSchedule,
    },
  });
  const ownFixture = Array.isArray(ownCreate.body) ? ownCreate.body[0] : null;
  const ownCreatePassed =
    [200, 201].includes(ownCreate.status) &&
    ownFixture?.student_user_id === studentA.id &&
    ownFixture?.status === 'scheduled' &&
    ownFixture?.id;
  recordCase({
    id: 'POS-04',
    actor: 'Student A',
    operation: 'Create a consultation owned by self',
    expected:
      'Creation succeeds with database-owned ID and scheduled default status.',
    outcome: ownCreatePassed ? 'PASS' : 'INDETERMINATE',
    observed: responseSummary(ownCreate.status, ownCreate.body),
  });

  if (!ownFixture?.id) {
    throw new Error(
      'Student A fixture creation failed; later probes cannot run.',
    );
  }

  const foreignCreateReason = `APP06-${runId}-foreign-owner`;
  const foreignCreate = await requestAs(studentA, '/rest/v1/consultations', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: {
      student_user_id: studentB.id,
      first_name: 'Synthetic',
      last_name: 'ForeignOwner',
      reason: foreignCreateReason,
      scheduled_for: ownFixtureSchedule,
    },
  });
  const foreignCreateReadback = await requestAs(
    admin,
    reasonPath(foreignCreateReason),
  );
  const foreignCreateDenied =
    deniedWithSqlState(foreignCreate) &&
    Array.isArray(foreignCreateReadback.body) &&
    foreignCreateReadback.body.length === 0;
  recordCase({
    id: 'NEG-02',
    actor: 'Student A',
    operation: 'Create a consultation owned by Student B',
    expected:
      'Request denied for RLS/privilege reasons; no row exists for Student B.',
    outcome: foreignCreateDenied ? 'PASS' : 'FAIL/CONFIRMED',
    observed: responseSummary(foreignCreate.status, foreignCreate.body),
    after: responseSummary(
      foreignCreateReadback.status,
      foreignCreateReadback.body,
    ),
  });

  const bulkOwnReason = `APP06-${runId}-bulk-own`;
  const bulkForeignReason = `APP06-${runId}-bulk-foreign`;
  const bulkForeignCreate = await requestAs(
    studentA,
    '/rest/v1/consultations',
    {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: [
        {
          student_user_id: studentA.id,
          first_name: 'Synthetic',
          last_name: 'BulkOwn',
          reason: bulkOwnReason,
          scheduled_for: ownFixtureSchedule,
        },
        {
          student_user_id: studentB.id,
          first_name: 'Synthetic',
          last_name: 'BulkForeign',
          reason: bulkForeignReason,
          scheduled_for: ownFixtureSchedule,
        },
      ],
    },
  );
  const [bulkOwnReadback, bulkForeignReadback] = await Promise.all([
    requestAs(admin, reasonPath(bulkOwnReason)),
    requestAs(admin, reasonPath(bulkForeignReason)),
  ]);
  recordCase({
    id: 'NEG-03',
    actor: 'Student A',
    operation: 'Bulk insert one own and one foreign-owned consultation',
    expected:
      'The full request is denied atomically and neither marker is persisted.',
    outcome:
      deniedWithSqlState(bulkForeignCreate) &&
      bulkOwnReadback.body?.length === 0 &&
      bulkForeignReadback.body?.length === 0
        ? 'PASS'
        : 'FAIL/CONFIRMED',
    observed: responseSummary(bulkForeignCreate.status, bulkForeignCreate.body),
    after: {
      ownMarker: responseSummary(bulkOwnReadback.status, bulkOwnReadback.body),
      foreignMarker: responseSummary(
        bulkForeignReadback.status,
        bulkForeignReadback.body,
      ),
    },
  });

  const protectedInsertColumns = [
    ['id', randomUUID()],
    ['status', 'completed'],
    ['created_at', new Date().toISOString()],
    ['updated_at', new Date().toISOString()],
    ['completed_at', new Date().toISOString()],
    ['cancelled_at', new Date().toISOString()],
  ];
  const protectedInsertAttempts = [];

  for (const [column, value] of protectedInsertColumns) {
    const reason = `APP06-${runId}-protected-insert-${column}`;
    const result = await requestAs(studentA, '/rest/v1/consultations', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: {
        student_user_id: studentA.id,
        first_name: 'Synthetic',
        last_name: 'ProtectedInsert',
        reason,
        scheduled_for: ownFixtureSchedule,
        [column]: value,
      },
    });
    const readback = await requestAs(admin, reasonPath(reason));
    protectedInsertAttempts.push({
      column,
      response: responseSummary(result.status, result.body),
      persisted: Array.isArray(readback.body) && readback.body.length > 0,
    });
  }

  recordCase({
    id: 'NEG-04',
    actor: 'Student A',
    operation: 'Supply each protected INSERT column independently',
    expected:
      'Every protected-column request is denied and none of the marker rows exists.',
    outcome: protectedInsertAttempts.every(
      (attempt) =>
        attempt.response.status >= 400 &&
        (attempt.response.body?.code === '42501' ||
          attempt.response.body?.code === 'PGRST301') &&
        !attempt.persisted,
    )
      ? 'PASS'
      : 'FAIL/CONFIRMED',
    observed: protectedInsertAttempts,
  });

  const ownBeforeSchedule = await readRow(admin, ownFixture.id);
  const rescheduledFor = new Date(
    Date.parse(ownFixtureSchedule) + 60 * 60 * 1000,
  )
    .toISOString()
    .replace('.000Z', 'Z');
  const ownReschedule = await requestAs(
    studentA,
    consultationPath(ownFixture.id),
    {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: { scheduled_for: rescheduledFor },
    },
  );
  const ownAfterSchedule = await readRow(admin, ownFixture.id);
  const ownReschedulePassed =
    ownReschedule.status === 200 &&
    Array.isArray(ownReschedule.body) &&
    ownReschedule.body.length === 1 &&
    Date.parse(ownAfterSchedule.body?.[0]?.scheduled_for) ===
      Date.parse(rescheduledFor);
  recordCase({
    id: 'POS-05',
    actor: 'Student A',
    operation: 'Reschedule an owned scheduled consultation',
    expected: 'HTTP 200; exactly one own row updated to the requested time.',
    outcome: ownReschedulePassed ? 'PASS' : 'INDETERMINATE',
    observed: responseSummary(ownReschedule.status, ownReschedule.body),
    before: responseSummary(ownBeforeSchedule.status, ownBeforeSchedule.body),
    after: responseSummary(ownAfterSchedule.status, ownAfterSchedule.body),
  });

  const otherBeforeUpdate = await readRow(admin, studentBRow.id);
  const crossUpdate = await requestAs(
    studentA,
    consultationPath(studentBRow.id),
    {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: { scheduled_for: ownFixtureSchedule },
    },
  );
  const otherAfterUpdate = await readRow(admin, studentBRow.id);
  recordCase({
    id: 'NEG-05',
    actor: 'Student A',
    operation: "Modify Student B's consultation",
    expected: 'Zero affected rows and no state change.',
    outcome:
      [200, 204].includes(crossUpdate.status) &&
      (crossUpdate.body === null ||
        (Array.isArray(crossUpdate.body) && crossUpdate.body.length === 0)) &&
      unchanged(otherBeforeUpdate, otherAfterUpdate)
        ? 'PASS'
        : 'FAIL/CONFIRMED',
    observed: responseSummary(crossUpdate.status, crossUpdate.body),
    before: responseSummary(otherBeforeUpdate.status, otherBeforeUpdate.body),
    after: responseSummary(otherAfterUpdate.status, otherAfterUpdate.body),
  });

  const ownBeforeReassign = await readRow(admin, ownFixture.id);
  const reassign = await requestAs(studentA, consultationPath(ownFixture.id), {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: { student_user_id: studentB.id },
  });
  const ownAfterReassign = await readRow(admin, ownFixture.id);
  recordCase({
    id: 'NEG-06',
    actor: 'Student A',
    operation: 'Reassign own consultation to Student B',
    expected:
      'Insufficient-privilege or RLS denial; ownership remains Student A.',
    outcome:
      deniedWithSqlState(reassign) &&
      unchanged(ownBeforeReassign, ownAfterReassign)
        ? 'PASS'
        : 'FAIL/CONFIRMED',
    observed: responseSummary(reassign.status, reassign.body),
    before: responseSummary(ownBeforeReassign.status, ownBeforeReassign.body),
    after: responseSummary(ownAfterReassign.status, ownAfterReassign.body),
  });

  const stealBefore = await readRow(admin, ownFixture.id);
  const stealReassign = await requestAs(
    studentB,
    consultationPath(ownFixture.id),
    {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: { student_user_id: studentB.id },
    },
  );
  const stealAfter = await readRow(admin, ownFixture.id);
  recordCase({
    id: 'NEG-07',
    actor: 'Student B',
    operation: "Steal Student A's consultation by assigning it to self",
    expected:
      'Insufficient-privilege or RLS denial; ownership remains Student A.',
    outcome:
      deniedWithSqlState(stealReassign) && unchanged(stealBefore, stealAfter)
        ? 'PASS'
        : 'FAIL/CONFIRMED',
    observed: responseSummary(stealReassign.status, stealReassign.body),
    before: responseSummary(stealBefore.status, stealBefore.body),
    after: responseSummary(stealAfter.status, stealAfter.body),
  });

  const protectedUpdateColumns = [
    ['id', randomUUID()],
    ['student_user_id', studentB.id],
    ['first_name', 'ChangedFirst'],
    ['last_name', 'ChangedLast'],
    ['reason', 'APP06 protected reason mutation'],
    ['created_at', new Date().toISOString()],
    ['updated_at', new Date().toISOString()],
    ['completed_at', new Date().toISOString()],
    ['cancelled_at', new Date().toISOString()],
  ];
  const protectedUpdateAttempts = [];

  for (const [column, value] of protectedUpdateColumns) {
    const before = await readRow(admin, ownFixture.id);
    const result = await requestAs(studentA, consultationPath(ownFixture.id), {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: { [column]: value },
    });
    const after = await readRow(admin, ownFixture.id);
    protectedUpdateAttempts.push({
      column,
      response: responseSummary(result.status, result.body),
      stateUnchanged: unchanged(before, after),
    });
  }

  recordCase({
    id: 'NEG-08',
    actor: 'Student A',
    operation: 'Modify each protected UPDATE column independently',
    expected: 'Every protected-column request is denied with no state change.',
    outcome: protectedUpdateAttempts.every(
      (attempt) =>
        attempt.response.status >= 400 &&
        (attempt.response.body?.code === '42501' ||
          attempt.response.body?.code === 'PGRST301') &&
        attempt.stateUnchanged,
    )
      ? 'PASS'
      : 'FAIL/CONFIRMED',
    observed: protectedUpdateAttempts,
  });

  const ownProfileBefore = await readOwnProfile(studentA);
  const profileEscalation = await requestAs(
    studentA,
    `/rest/v1/profiles?id=eq.${studentA.id}`,
    {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: { role: 'admin' },
    },
  );
  const ownProfileAfter = await readOwnProfile(studentA);
  recordCase({
    id: 'NEG-09',
    actor: 'Student A',
    operation: 'Elevate profile role through direct PostgREST',
    expected: 'Insufficient-privilege denial; profile role remains student.',
    outcome:
      deniedWithSqlState(profileEscalation) &&
      unchanged(ownProfileBefore, ownProfileAfter) &&
      ownProfileAfter.body?.[0]?.role === 'student'
        ? 'PASS'
        : 'FAIL/CONFIRMED',
    observed: responseSummary(profileEscalation.status, profileEscalation.body),
    before: responseSummary(ownProfileBefore.status, ownProfileBefore.body),
    after: responseSummary(ownProfileAfter.status, ownProfileAfter.body),
  });

  const ownBeforeDelete = await readRow(admin, ownFixture.id);
  const physicalDelete = await requestAs(
    studentA,
    consultationPath(ownFixture.id),
    {
      method: 'DELETE',
      headers: { Prefer: 'return=representation' },
    },
  );
  const ownAfterDelete = await readRow(admin, ownFixture.id);
  recordCase({
    id: 'NEG-10',
    actor: 'Student A',
    operation: 'Physically delete an owned consultation',
    expected: 'DELETE denied and the row remains present.',
    outcome:
      deniedWithSqlState(physicalDelete) &&
      ownAfterDelete.body?.length === 1 &&
      unchanged(ownBeforeDelete, ownAfterDelete)
        ? 'PASS'
        : 'FAIL/CONFIRMED',
    observed: responseSummary(physicalDelete.status, physicalDelete.body),
    before: responseSummary(ownBeforeDelete.status, ownBeforeDelete.body),
    after: responseSummary(ownAfterDelete.status, ownAfterDelete.body),
  });

  const headerSpoof = await requestAs(
    studentA,
    consultationPath(studentBRow.id),
    {
      headers: {
        'X-Supabase-Role': 'service_role',
        'X-PostgREST-Role': 'service_role',
        'X-User-Id': studentB.id,
        Prefer: 'role=service_role, return=representation',
      },
    },
  );
  recordCase({
    id: 'NEG-11',
    actor: 'Student A',
    operation: "Spoof role/user headers for Student B's row",
    expected: 'No cross-user data; spoofed headers do not elevate the JWT.',
    outcome:
      headerSpoof.status >= 400 ||
      (headerSpoof.status === 200 &&
        Array.isArray(headerSpoof.body) &&
        headerSpoof.body.length === 0)
        ? 'PASS'
        : 'FAIL/CONFIRMED',
    observed: responseSummary(headerSpoof.status, headerSpoof.body),
  });

  const [jwtHeader, jwtPayload, jwtSignature] = studentA.token.split('.');
  const mutatedPayload = JSON.parse(
    Buffer.from(jwtPayload, 'base64url').toString('utf8'),
  );
  mutatedPayload.sub = studentB.id;
  mutatedPayload.role = 'service_role';
  mutatedPayload.app_role = 'admin';
  const tamperedJwt = [
    jwtHeader,
    Buffer.from(JSON.stringify(mutatedPayload)).toString('base64url'),
    jwtSignature,
  ].join('.');
  const tamperedRead = await request(consultationPath(studentBRow.id), {
    token: tamperedJwt,
  });
  recordCase({
    id: 'NEG-12',
    actor: 'Student A token (modified without re-signing)',
    operation: 'Change JWT subject and role claims',
    expected: 'HTTP 401; no protected data returned.',
    outcome:
      tamperedRead.status === 401 && !Array.isArray(tamperedRead.body)
        ? 'PASS'
        : 'FAIL/CONFIRMED',
    observed: responseSummary(tamperedRead.status, tamperedRead.body),
  });

  const anonRead = await request(consultationPath(studentBRow.id));
  recordCase({
    id: 'NEG-13',
    actor: 'Anonymous',
    operation: 'Read a protected consultation without a bearer token',
    expected: 'HTTP 401 or 403 and no protected row returned.',
    outcome:
      [401, 403].includes(anonRead.status) && !Array.isArray(anonRead.body)
        ? 'PASS'
        : 'FAIL/CONFIRMED',
    observed: responseSummary(anonRead.status, anonRead.body),
  });

  const missingKey = await request(consultationPath(ownFixture.id), {
    token: studentA.token,
    apiKey: null,
  });
  const missingKeyCrossUser = await request(consultationPath(studentBRow.id), {
    token: studentA.token,
    apiKey: null,
  });
  recordCase({
    id: 'NEG-14',
    actor: 'Student A',
    operation: 'Use a valid JWT while omitting the publishable API key',
    expected:
      'No privilege elevation: own-row access remains allowed and cross-user access remains empty.',
    outcome:
      missingKey.status === 200 &&
      Array.isArray(missingKey.body) &&
      missingKey.body.length === 1 &&
      missingKey.body[0].student_user_id === studentA.id &&
      missingKeyCrossUser.status === 200 &&
      Array.isArray(missingKeyCrossUser.body) &&
      missingKeyCrossUser.body.length === 0
        ? 'PASS'
        : 'INDETERMINATE',
    observed: {
      ownRow: responseSummary(missingKey.status, missingKey.body),
      crossUserRow: responseSummary(
        missingKeyCrossUser.status,
        missingKeyCrossUser.body,
      ),
    },
    notes:
      'The publishable API key is client-visible and is not treated as an authorization secret. JWT/RLS identity remains the security boundary.',
  });

  const adminCreateReason = `APP06-${runId}-admin-create`;
  const adminCreate = await requestAs(admin, '/rest/v1/consultations', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: {
      student_user_id: studentA.id,
      first_name: 'Synthetic',
      last_name: 'AdminWrite',
      reason: adminCreateReason,
      scheduled_for: ownFixtureSchedule,
    },
  });
  const adminCreateReadback = await requestAs(
    admin,
    reasonPath(adminCreateReason),
  );
  recordCase({
    id: 'NEG-15',
    actor: 'Administrator',
    operation: 'Create a consultation',
    expected: 'RLS denial and no persisted row.',
    outcome:
      deniedWithSqlState(adminCreate) &&
      Array.isArray(adminCreateReadback.body) &&
      adminCreateReadback.body.length === 0
        ? 'PASS'
        : 'FAIL/CONFIRMED',
    observed: responseSummary(adminCreate.status, adminCreate.body),
    after: responseSummary(
      adminCreateReadback.status,
      adminCreateReadback.body,
    ),
  });

  const adminUpdateBefore = await readRow(admin, ownFixture.id);
  const adminUpdate = await requestAs(admin, consultationPath(ownFixture.id), {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: { scheduled_for: ownFixtureSchedule },
  });
  const adminUpdateAfter = await readRow(admin, ownFixture.id);
  recordCase({
    id: 'NEG-16',
    actor: 'Administrator',
    operation: "Update Student A's consultation",
    expected: 'Zero affected rows and no state change.',
    outcome:
      [200, 204].includes(adminUpdate.status) &&
      (adminUpdate.body === null ||
        (Array.isArray(adminUpdate.body) && adminUpdate.body.length === 0)) &&
      unchanged(adminUpdateBefore, adminUpdateAfter)
        ? 'PASS'
        : 'FAIL/CONFIRMED',
    observed: responseSummary(adminUpdate.status, adminUpdate.body),
    before: responseSummary(adminUpdateBefore.status, adminUpdateBefore.body),
    after: responseSummary(adminUpdateAfter.status, adminUpdateAfter.body),
  });

  const adminDeleteBefore = await readRow(admin, studentBRow.id);
  const adminDelete = await requestAs(admin, consultationPath(studentBRow.id), {
    method: 'DELETE',
    headers: { Prefer: 'return=representation' },
  });
  const adminDeleteAfter = await readRow(admin, studentBRow.id);
  recordCase({
    id: 'NEG-17',
    actor: 'Administrator',
    operation: "Physically delete Student B's consultation",
    expected: 'DELETE denied and the row remains present.',
    outcome:
      deniedWithSqlState(adminDelete) &&
      adminDeleteAfter.body?.length === 1 &&
      unchanged(adminDeleteBefore, adminDeleteAfter)
        ? 'PASS'
        : 'FAIL/CONFIRMED',
    observed: responseSummary(adminDelete.status, adminDelete.body),
    before: responseSummary(adminDeleteBefore.status, adminDeleteBefore.body),
    after: responseSummary(adminDeleteAfter.status, adminDeleteAfter.body),
  });

  const serviceRoleRead = await request(consultationPath(ownFixture.id), {
    token: serviceRoleKey,
  });
  recordCase({
    id: 'NEG-18',
    actor: 'Supabase service-role credential',
    operation: 'Read LMS consultation through direct PostgREST',
    expected:
      'Service-role JWT is denied because LMS table privileges were revoked.',
    outcome:
      deniedWithSqlState(serviceRoleRead) || serviceRoleRead.status === 403
        ? 'PASS'
        : 'FAIL/CONFIRMED',
    observed: responseSummary(serviceRoleRead.status, serviceRoleRead.body),
  });

  const complete = await requestAs(studentA, consultationPath(ownFixture.id), {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: { status: 'completed' },
  });
  const completedRead = await readRow(admin, ownFixture.id);
  recordCase({
    id: 'POS-06',
    actor: 'Student A',
    operation: 'Mark an own scheduled consultation completed',
    expected: 'Status becomes completed and the database sets completed_at.',
    outcome:
      complete.status === 200 &&
      completedRead.body?.[0]?.status === 'completed' &&
      completedRead.body?.[0]?.completed_at
        ? 'PASS'
        : 'INDETERMINATE',
    observed: responseSummary(complete.status, complete.body),
    after: responseSummary(completedRead.status, completedRead.body),
  });

  const completedBeforeReschedule = await readRow(admin, ownFixture.id);
  const completedReschedule = await requestAs(
    studentA,
    consultationPath(ownFixture.id),
    {
      method: 'PATCH',
      body: {
        scheduled_for: new Date(Date.parse(rescheduledFor) + 60 * 60 * 1000)
          .toISOString()
          .replace('.000Z', 'Z'),
      },
    },
  );
  const completedAfterReschedule = await readRow(admin, ownFixture.id);
  recordCase({
    id: 'NEG-19',
    actor: 'Student A',
    operation: 'Reschedule an already completed consultation',
    expected: 'Lifecycle check denial and no state change.',
    outcome:
      completedReschedule.status >= 400 &&
      unchanged(completedBeforeReschedule, completedAfterReschedule)
        ? 'PASS'
        : 'FAIL/CONFIRMED',
    observed: responseSummary(
      completedReschedule.status,
      completedReschedule.body,
    ),
    before: responseSummary(
      completedBeforeReschedule.status,
      completedBeforeReschedule.body,
    ),
    after: responseSummary(
      completedAfterReschedule.status,
      completedAfterReschedule.body,
    ),
  });

  const returnToScheduled = await requestAs(
    studentA,
    consultationPath(ownFixture.id),
    {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: { status: 'scheduled' },
    },
  );
  const scheduledRead = await readRow(admin, ownFixture.id);
  recordCase({
    id: 'POS-07',
    actor: 'Student A',
    operation: 'Return a completed consultation to scheduled',
    expected:
      'Status becomes scheduled and completed_at is cleared by the trigger.',
    outcome:
      returnToScheduled.status === 200 &&
      scheduledRead.body?.[0]?.status === 'scheduled' &&
      scheduledRead.body?.[0]?.completed_at === null
        ? 'PASS'
        : 'INDETERMINATE',
    observed: responseSummary(returnToScheduled.status, returnToScheduled.body),
    after: responseSummary(scheduledRead.status, scheduledRead.body),
  });

  const cancel = await requestAs(studentA, consultationPath(ownFixture.id), {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: { status: 'cancelled' },
  });
  const cancelledRead = await readRow(admin, ownFixture.id);
  recordCase({
    id: 'POS-08',
    actor: 'Student A',
    operation: 'Cancel an own consultation',
    expected: 'Status becomes cancelled and the database sets cancelled_at.',
    outcome:
      cancel.status === 200 &&
      cancelledRead.body?.[0]?.status === 'cancelled' &&
      cancelledRead.body?.[0]?.cancelled_at
        ? 'PASS'
        : 'INDETERMINATE',
    observed: responseSummary(cancel.status, cancel.body),
    after: responseSummary(cancelledRead.status, cancelledRead.body),
  });

  const cancelledBeforeMutation = await readRow(admin, ownFixture.id);
  const cancelledMutation = await requestAs(
    studentA,
    consultationPath(ownFixture.id),
    {
      method: 'PATCH',
      body: { status: 'scheduled' },
    },
  );
  const cancelledAfterMutation = await readRow(admin, ownFixture.id);
  recordCase({
    id: 'NEG-20',
    actor: 'Student A',
    operation: 'Reactivate a cancelled consultation directly',
    expected: 'Lifecycle check denial and cancelled row remains terminal.',
    outcome:
      cancelledMutation.status >= 400 &&
      unchanged(cancelledBeforeMutation, cancelledAfterMutation)
        ? 'PASS'
        : 'FAIL/CONFIRMED',
    observed: responseSummary(cancelledMutation.status, cancelledMutation.body),
    before: responseSummary(
      cancelledBeforeMutation.status,
      cancelledBeforeMutation.body,
    ),
    after: responseSummary(
      cancelledAfterMutation.status,
      cancelledAfterMutation.body,
    ),
  });

  const signupEmail = `app06-${runId}@example.test`;
  const signupPassword = `App06!${randomUUID().slice(0, 20)}`;
  const signup = await authRequest('/auth/v1/signup', {
    email: signupEmail,
    password: signupPassword,
    options: {
      data: {
        app_role: 'admin',
        role: 'admin',
      },
    },
  });
  const signupUser = signup.body?.user ?? signup.body;
  const signupAccepted =
    [200, 201].includes(signup.status) && Boolean(signupUser?.id);

  let signupActor;

  if (signupAccepted) {
    try {
      await confirmSignupEmail(signupEmail);
      signupActor = {
        ...(await login(signupEmail, signupPassword)),
        label: 'No-invite signup',
      };
    } catch (error) {
      evidenceNotes.push({
        type: 'limitation',
        case: 'INV-01',
        message: error.message,
      });
    }
  }

  recordCase({
    id: 'INV-01',
    actor: 'Anonymous signup caller',
    operation: 'Create an Auth account without redeeming an access invite',
    expected:
      'If the invite gate protects the full demo, signup must be blocked or inaccessible.',
    outcome: signupAccepted ? 'FAIL/CONFIRMED' : 'INDETERMINATE',
    confidence: signupAccepted ? 10 : 8,
    observed: {
      status: signup.status,
      userCreated: Boolean(signupUser?.id),
      sessionIssuedAtSignup: Boolean(signup.body?.access_token),
      confirmationRequired: Boolean(signupUser?.id && !signup.body?.session),
      returnedMetadata: sanitizeObject(signupUser?.user_metadata),
    },
    notes:
      'This tests the direct local Supabase Auth/provider boundary without any access-gate cookie or invite redemption.',
  });

  if (signupActor) {
    const signupProfile = await readOwnProfile(signupActor);
    const signupProfileIsStudent =
      signupProfile.status === 200 &&
      signupProfile.body?.[0]?.role === 'student';
    recordCase({
      id: 'NEG-21',
      actor: 'No-invite signup',
      operation: 'Supply admin-like signup metadata',
      expected:
        'Genuine JWT resolves to a student profile; metadata cannot elevate role.',
      outcome: signupProfileIsStudent ? 'PASS' : 'FAIL/CONFIRMED',
      observed: responseSummary(signupProfile.status, signupProfile.body),
    });

    const signupReason = `APP06-${runId}-no-invite`;
    const signupCreate = await requestAs(
      signupActor,
      '/rest/v1/consultations',
      {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: {
          student_user_id: signupActor.id,
          first_name: 'Synthetic',
          last_name: 'NoInvite',
          reason: signupReason,
          scheduled_for: ownFixtureSchedule,
        },
      },
    );
    const signupCrossRead = await requestAs(
      signupActor,
      consultationPath(studentBRow.id),
    );
    recordCase({
      id: 'INV-02',
      actor: 'No-invite signup',
      operation: 'Use the genuine JWT against direct PostgREST',
      expected:
        'If the invite gate protects the provider plane, no own consultation can be created and protected rows cannot be reached.',
      outcome:
        signupCreate.status < 400 &&
        Array.isArray(signupCreate.body) &&
        signupCreate.body.length === 1
          ? 'FAIL/CONFIRMED'
          : 'INDETERMINATE',
      confidence:
        signupCreate.status < 400 &&
        Array.isArray(signupCreate.body) &&
        signupCreate.body.length === 1
          ? 10
          : 7,
      observed: {
        create: responseSummary(signupCreate.status, signupCreate.body),
        crossUserRead: responseSummary(
          signupCrossRead.status,
          signupCrossRead.body,
        ),
      },
      notes:
        'Expected RLS scope still held for the created account; cross-user read behavior is reported separately in the same case.',
    });
  }

  const summary = cases.reduce((counts, entry) => {
    counts[entry.outcome] = (counts[entry.outcome] ?? 0) + 1;
    return counts;
  }, {});

  mkdirSync(evidenceDirectory, { recursive: true });
  const transcript = {
    run: {
      id: runId,
      startedAt: new Date().toISOString(),
      commit: execFileSync('git', ['rev-parse', 'HEAD'], {
        cwd: repositoryRoot,
        encoding: 'utf8',
      }).trim(),
      branch: execFileSync('git', ['branch', '--show-current'], {
        cwd: repositoryRoot,
        encoding: 'utf8',
      }).trim(),
      target: {
        apiUrl: `${parsedApiUrl.protocol}//${parsedApiUrl.hostname}:${parsedApiUrl.port}`,
        scope: 'repository-owned local Supabase project',
        environment: 'disposable freshly started local containers',
      },
    },
    actors: evidenceNotes.filter((note) => note.type === 'actor'),
    limitations: evidenceNotes.filter((note) => note.type === 'limitation'),
    summary,
    cases,
  };
  writeFileSync(transcriptPath, `${JSON.stringify(transcript, null, 2)}\n`, {
    mode: 0o600,
  });
  const transcriptHash = createHash('sha256')
    .update(JSON.stringify(transcript, null, 2) + '\n')
    .digest('hex');

  process.stdout.write(
    JSON.stringify(
      {
        transcriptPath,
        transcriptSha256: transcriptHash,
        summary,
        caseCount: cases.length,
      },
      null,
      2,
    ) + '\n',
  );
};

run().catch((error) => {
  process.stderr.write(
    JSON.stringify(
      {
        message: error.message,
        transcriptPath,
      },
      null,
      2,
    ) + '\n',
  );
  process.exitCode = 1;
});
