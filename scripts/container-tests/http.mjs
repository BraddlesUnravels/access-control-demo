import { isDeepStrictEqual } from 'node:util';
import { StageError } from './docker.mjs';

const DEFAULT_REQUEST_TIMEOUT_MS = 5_000;

export class CookieJar {
  constructor(entries = []) {
    this.cookies = new Map(entries);
  }

  clone() {
    return new CookieJar(this.cookies.entries());
  }

  set(name, value) {
    if (!value) {
      this.cookies.delete(name);
      return;
    }

    this.cookies.set(name, value);
  }

  get(name) {
    return this.cookies.get(name);
  }

  applySetCookieHeaders(headers) {
    const setCookieHeaders =
      typeof headers.getSetCookie === 'function'
        ? headers.getSetCookie()
        : [headers.get('set-cookie')].filter(Boolean);

    for (const setCookieHeader of setCookieHeaders) {
      const cookiePair = setCookieHeader.split(';', 1)[0];
      const separatorIndex = cookiePair.indexOf('=');

      if (separatorIndex <= 0) continue;

      const name = cookiePair.slice(0, separatorIndex).trim();
      const value = cookiePair.slice(separatorIndex + 1).trim();

      this.set(name, value);
    }
  }

  toRequestHeader() {
    return [...this.cookies.entries()]
      .map(([name, value]) => `${name}=${value}`)
      .join('; ');
  }
}

export const waitForHealth = async (url) => {
  const attempts = 40;
  let actualStatus = 'no response';

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        redirect: 'error',
        signal: AbortSignal.timeout(4_000),
      });
      actualStatus = response.status;

      if (response.ok) {
        const body = await response.json();

        if (body.status === 'ok') {
          console.log(`Health expected 2xx/ok, actual ${actualStatus}/ok.`);
          return;
        }
      }
    } catch {
      // The application container may still be starting.
    }

    await new Promise((resolve) => setTimeout(resolve, 1_500));
  }

  throw new StageError(
    `Health deadline exceeded. Expected 2xx/ok, last HTTP status: ${actualStatus}.`,
  );
};

const request = async (
  url,
  init = {},
  cookieJar,
  timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
) => {
  const headers = new Headers(init.headers);
  const cookieHeader = cookieJar?.toRequestHeader();

  if (cookieHeader) {
    headers.set('Cookie', cookieHeader);
  }

  const response = await fetch(url, {
    ...init,
    headers,
    redirect: 'manual',
    signal: AbortSignal.timeout(timeoutMs),
  });

  cookieJar?.applySetCookieHeaders(response.headers);

  return response;
};

const classifyRequestFailure = (error) => {
  if (error && typeof error === 'object' && 'name' in error) {
    if (error.name === 'TimeoutError') return 'timeout';
    if (error.name === 'AbortError') return 'abort';
  }

  if (error instanceof TypeError) return 'transport failure';

  return 'other';
};

export const assertStatus = async (
  scenario,
  url,
  expectedStatus,
  init = {},
  cookieJar = undefined,
  timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
) => {
  const evidence = `${scenario}: HTTP ${init.method ?? 'GET'} expected ${expectedStatus}, actual`;
  let response;
  const startedAt = performance.now();
  try {
    response = await request(url, init, cookieJar, timeoutMs);
  } catch (error) {
    const elapsedMs = Math.round(performance.now() - startedAt);
    throw new StageError(
      `${evidence} no response (${classifyRequestFailure(error)}, ${elapsedMs}ms).`,
    );
  }

  const result = `${evidence} ${response.status}.`;
  if (response.status !== expectedStatus) {
    throw new StageError(result);
  }

  console.log(result);
  return response;
};

export const assertJson = async (
  scenario,
  url,
  expectedStatus,
  init = {},
  cookieJar = undefined,
) => {
  const response = await assertStatus(
    scenario,
    url,
    expectedStatus,
    init,
    cookieJar,
  );
  try {
    return await response.json();
  } catch {
    throw new StageError(`${scenario}: expected a JSON response.`);
  }
};

export const assert = (condition, message) => {
  if (!condition) {
    throw new StageError(message);
  }
};

export const assertOwnerReadback = (target, ownerPayload) => {
  assert(
    Array.isArray(ownerPayload?.data) &&
      isDeepStrictEqual(
        ownerPayload.data.find((row) => row.id === target.id),
        target,
      ),
    'Owner readback: target consultation changed or disappeared after denial.',
  );
  console.log(
    'PASS owner readback: target consultation unchanged after denial.',
  );
};
