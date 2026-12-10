import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = process.cwd();

console.log('=== TEST SUITE: SECURITY AUDIT REMEDIATION (SMSI AUD NGT_2026_01) ===');

// 1. Chargement et exécution directe de la logique de safeRedirect (NGT-022 & NGT-015)
const safeRedirectTs = fs.readFileSync(path.join(root, 'src/lib/safeRedirect.ts'), 'utf8');
const safeRedirectJs = safeRedirectTs
  .replace(/export function /g, 'function ')
  .replace(/: string \| null \| undefined/g, '')
  .replace(/: string\?: string/g, '')
  .replace(/currentOrigin\?: string/g, 'currentOrigin')
  .replace(/: boolean/g, '')
  .replace(/: string \| undefined/g, '')
  .replace(/: string/g, '')
  .replace(/: RegExp\[\]/g, '')
  .replace(/: URL/g, '') +
  '\nmodule.exports = { sanitizeInternalRedirect, sanitizeNotificationDestination };';

const redirectSandbox = { module: { exports: {} }, URL, decodeURIComponent };
vm.runInNewContext(safeRedirectJs, redirectSandbox);
const { sanitizeInternalRedirect, sanitizeNotificationDestination } = redirectSandbox.module.exports;

console.log('[NGT-022] Testing Open Redirect protections...');
const maliciousPayloads = [
  '//example.com',
  '///example.com',
  '/\\example.com',
  '/%2fexample.com',
  '/%5cexample.com',
  'https://example.com',
  'http://example.com/panier',
  'javascript:alert(1)',
  'data:text/html,<script>alert(1)</script>',
  '/catalogue/../../etc/passwd',
  '/connexion',
  '/inscription',
  '/verification-otp',
  '/api/backend/api/v1/auth/me',
  '/route-inconnue',
];

for (const payload of maliciousPayloads) {
  assert.equal(
    sanitizeInternalRedirect(payload, '/compte'),
    '/compte',
    `Expected malicious next="${payload}" to fall back to /compte`
  );
  assert.equal(
    sanitizeInternalRedirect(payload, ''),
    '',
    `Expected malicious next="${payload}" to fall back to empty string`
  );
}

assert.equal(sanitizeInternalRedirect('/panier', '/compte'), '/panier');
assert.equal(sanitizeInternalRedirect('/catalogue?q=fecafoot', '/compte'), '/catalogue?q=fecafoot');
assert.equal(sanitizeInternalRedirect('/compte?tab=billets', '/compte'), '/compte?tab=billets');
assert.equal(sanitizeInternalRedirect('/evenement/match-123', '/compte'), '/evenement/match-123');
assert.equal(
  sanitizeInternalRedirect('/transfert/invitation/7d388b39671e49eb89c6afa5b217397b', '/compte'),
  '/transfert/invitation/7d388b39671e49eb89c6afa5b217397b'
);
assert.equal(
  sanitizeInternalRedirect('/transferts/invitation/tok_abc-123', '/compte'),
  '/transferts/invitation/tok_abc-123'
);

for (const authFile of [
  'src/app/connexion/page.tsx',
  'src/app/inscription/page.tsx',
  'src/app/verification-otp/page.tsx',
]) {
  const src = fs.readFileSync(path.join(root, authFile), 'utf8');
  assert.ok(
    src.includes('sanitizeInternalRedirect'),
    `${authFile} must use sanitizeInternalRedirect`
  );
  assert.ok(
    !src.includes("nextPath.startsWith('/')"),
    `${authFile} must not rely on nextPath.startsWith('/')`
  );
}

// 2. En-têtes HTTP, CSP, anti-iframe, nosniff, poweredByHeader (NGT-010, NGT-011, NGT-012, NGT-014)
console.log('[NGT-010/011/012/014] Testing Next.js security headers & CSP...');
const nextConfig = require(path.join(root, 'next.config.js'));
assert.equal(nextConfig.poweredByHeader, false, 'poweredByHeader must be false (NGT-012)');
const headerRules = await nextConfig.headers();
assert.ok(Array.isArray(headerRules) && headerRules.length > 0, 'headers() must return rules');
const headerMap = new Map(headerRules[0].headers.map((h) => [h.key.toLowerCase(), h.value]));

assert.equal(headerMap.get('x-frame-options'), 'DENY', 'X-Frame-Options must be DENY (NGT-014)');
assert.equal(
  headerMap.get('x-content-type-options'),
  'nosniff',
  'X-Content-Type-Options must be nosniff (NGT-011)'
);
const csp =
  headerMap.get('content-security-policy') || headerMap.get('content-security-policy-report-only');
assert.ok(csp, 'CSP header must be configured (NGT-010)');
for (const directive of [
  "default-src 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "worker-src 'self'",
]) {
  assert.ok(csp.includes(directive), `CSP must include "${directive}"`);
}

// 3. Auto-hébergement ressources externes (NGT-013) & Validation URL FCM Service Worker (NGT-015)
console.log('[NGT-013/015] Testing local fonts, local SW SDK & FCM URL validation...');
const globalsCss = fs.readFileSync(path.join(root, 'src/app/globals.css'), 'utf8');
assert.ok(
  !globalsCss.includes('fonts.googleapis.com'),
  'globals.css must not load external Google Fonts CSS (NGT-013)'
);
for (const fontFile of [
  'public/fonts/inter-latin.woff2',
  'public/fonts/plus-jakarta-sans-latin.woff2',
]) {
  assert.ok(fs.existsSync(path.join(root, fontFile)), `Missing self-hosted font ${fontFile}`);
}

const swCode = fs.readFileSync(path.join(root, 'public/firebase-messaging-sw.js'), 'utf8');
assert.ok(!swCode.includes('gstatic.com'), 'SW must not load scripts from gstatic.com (NGT-013)');

let capturedClickHandler = null;
let navigatedUrl = null;
const swSandbox = {
  URL,
  decodeURIComponent,
  importScripts: () => {},
  self: {
    location: { origin: 'https://ngticket.cm', protocol: 'https:' },
    FIREBASE_SW_CONFIG: null,
    addEventListener: (ev, fn) => {
      if (ev === 'notificationclick') capturedClickHandler = fn;
    },
  },
  clients: {
    matchAll: async () => [],
    openWindow: async (url) => {
      navigatedUrl = url;
    },
  },
};
vm.runInNewContext(swCode, swSandbox);
assert.ok(capturedClickHandler, 'SW must register notificationclick listener');

function simulateNotificationClick(url) {
  return new Promise((resolve, reject) => {
    try {
      capturedClickHandler({
        notification: { data: { url }, close: () => {} },
        waitUntil: (p) => {
          Promise.resolve(p).then(() => resolve(), reject);
        },
      });
    } catch (err) {
      reject(err);
    }
  });
}

for (const badFcmUrl of [
  'https://attacker.example/phish',
  '//attacker.example/phish',
  '/\\attacker.example',
  'javascript:alert(1)',
  '/api/backend/api/v1/auth/logout',
]) {
  await simulateNotificationClick(badFcmUrl);
  assert.equal(
    navigatedUrl,
    'https://ngticket.cm/compte?tab=notifications',
    `FCM URL "${badFcmUrl}" must fall back to /compte?tab=notifications`
  );
}

await simulateNotificationClick('/compte?tab=billets');
assert.equal(navigatedUrl, 'https://ngticket.cm/compte?tab=billets');

assert.equal(
  sanitizeNotificationDestination('https://evil.example/compte', 'https://ngticket.cm'),
  undefined
);
assert.equal(
  sanitizeNotificationDestination('https://ngticket.cm/panier', 'https://ngticket.cm'),
  '/panier'
);

// 4. Stockage HttpOnly des JWT (NGT-016) & règles Semgrep (3.1)
console.log('[NGT-016 & Semgrep] Testing absence of localStorage JWT writes & script hygiene...');
const apiTs = fs.readFileSync(path.join(root, 'src/lib/api.ts'), 'utf8');
const appCtxTs = fs.readFileSync(path.join(root, 'src/context/AppContext.tsx'), 'utf8');
const proxyRouteTs = fs.readFileSync(
  path.join(root, 'src/app/api/backend/[...path]/route.ts'),
  'utf8'
);

assert.ok(!apiTs.includes('localStorage.setItem(ACCESS_TOKEN_KEY'), 'api.ts must not store JWT in localStorage');
assert.ok(!appCtxTs.includes('localStorage.setItem(ACCESS_TOKEN_KEY'), 'AppContext.tsx must not store JWT in localStorage');
assert.ok(proxyRouteTs.includes('httpOnly: true'), 'BFF proxy route must set httpOnly cookies');

const swConfigScript = fs.readFileSync(
  path.join(root, 'scripts/write-firebase-sw-config.cjs'),
  'utf8'
);
assert.ok(
  swConfigScript.includes('replace(/\\r/g,'),
  'write-firebase-sw-config.cjs must use global regex /\\r/g'
);

const npmrc = fs.readFileSync(path.join(root, '.npmrc'), 'utf8');
assert.ok(npmrc.includes('min-release-age='), '.npmrc must define min-release-age');

console.log('ALL SECURITY REMEDIATION TESTS PASSED SUCCESSFULLY!');

