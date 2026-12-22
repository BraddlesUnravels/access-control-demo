import { chromium } from 'playwright';

const baseUrl = process.env.BASE_URL;
const accessGateCookie = process.env.ACCESS_GATE_COOKIE;

if (!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(baseUrl ?? '')) {
  throw new Error(
    'A loopback BASE_URL is required for the browser smoke test.',
  );
}

const browser = await chromium.launch({
  headless: true,
  executablePath: chromium.executablePath(),
});
const context = await browser.newContext({ serviceWorkers: 'block' });
await context.route('**/*', (route) =>
  new URL(route.request().url()).origin === baseUrl
    ? route.continue()
    : route.abort(),
);
const page = await context.newPage();
let browserErrors = 0;

page.on('console', (message) => {
  if (message.type() === 'error') browserErrors++;
});
page.on('pageerror', () => browserErrors++);

if (accessGateCookie) {
  await context.addCookies([
    {
      name: 'access_gate',
      value: accessGateCookie,
      url: baseUrl,
    },
  ]);
}

try {
  await page.goto(`${baseUrl}/auth/login`, { waitUntil: 'networkidle' });

  const accountButton = page
    .getByRole('button', { name: 'Use this account' })
    .first();
  await accountButton.click();

  const emailInput = page.locator('#email');
  const passwordInput = page.locator('#password');
  await emailInput.waitFor({ state: 'visible' });
  await passwordInput.waitFor({ state: 'visible' });

  if (!(await emailInput.inputValue()) || !(await passwordInput.inputValue())) {
    throw new Error(
      'Selecting a demo account did not populate the login form.',
    );
  }

  const showPasswordButton = page.getByRole('button', {
    name: 'Show password',
  });
  await showPasswordButton.click();

  if ((await passwordInput.getAttribute('type')) !== 'text') {
    throw new Error('Password visibility control did not reveal the password.');
  }

  await page.getByRole('button', { name: 'Hide password' }).click();

  if ((await passwordInput.getAttribute('type')) !== 'password') {
    throw new Error('Password visibility control did not hide the password.');
  }

  if (browserErrors > 0) {
    throw new Error(`Browser reported ${browserErrors} errors.`);
  }

  process.stdout.write('Production browser smoke test passed.\n');
} finally {
  await browser.close();
}
