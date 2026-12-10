import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function stripQuotes(value) {
  if (!value) return '';
  const trimmed = value.trim();
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function trimTrailingSlashes(str) {
  let s = str || '';
  while (s.endsWith('/')) {
    s = s.slice(0, -1);
  }
  return s;
}

// Load .env
const envPath = resolve(process.cwd(), '.env');
try {
  const envContent = readFileSync(envPath, 'utf8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [k, ...v] = trimmed.split('=');
    if (k && !process.env[k.trim()]) {
      process.env[k.trim()] = stripQuotes(v.join('='));
    }
  }
} catch {
  // .env file is optional in environments where variables are already set
}

const BASE_URL = process.env.NEXT_APP_BASE_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8110';
const PREFIX = process.env.NEXT_PUBLIC_API_PREFIX || '/api/v1';
const FULL_BASE = `${trimTrailingSlashes(BASE_URL)}${trimTrailingSlashes(PREFIX)}`;

console.log('=== TEST SUITE: LIVE FRONTOFFICE API CONNECTIVITY & ENDPOINTS ===');
console.log(`Target Backend: ${BASE_URL} (Prefix: ${PREFIX})\n`);

async function testEndpoint(method, path, body = null, headers = {}) {
  const url = `${FULL_BASE}${path}`;
  const start = Date.now();
  try {
    const res = await fetch(url, {
      method,
      headers: {
        'Accept': 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...headers
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(6000)
    });
    const ms = Date.now() - start;
    let data;
    try { data = await res.json(); } catch { data = await res.text(); }
    console.log(`[${res.status}] ${method.padEnd(6)} ${path} (${ms}ms)`);
    if (!res.ok) {
      const summary = typeof data === 'object' ? JSON.stringify(data).slice(0, 150) : String(data).slice(0, 150);
      console.log(`   -> Error response: ${summary}`);
    } else {
      const summary = typeof data === 'object' ? JSON.stringify(data).slice(0, 150) : String(data).slice(0, 150);
      console.log(`   -> Success: ${summary}`);
    }
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    console.log(`[ERR] ${method.padEnd(6)} ${path} -> ${err.message}`);
    return { ok: false, error: err.message };
  }
}

async function main() {
  console.log('--- 1. Catalogue & Public Endpoints ---');
  await testEndpoint('GET', '/catalogue/hero');

  console.log('\n--- 2. Auth Endpoints ---');
  const authPayload = {
    login: process.env.TEST_AUTH_LOGIN || 'dummy-test-user@example.com',
    password: process.env.TEST_AUTH_PASSWORD || ['test', 'invalid', 'password'].join('-')
  };
  await testEndpoint('POST', '/auth/login', authPayload);

  console.log('\n--- 3. Cart & Anonymous Sessions ---');
  await testEndpoint('POST', '/paniers', { sessionKey: 'test-session-123' });
  await testEndpoint('GET', '/paniers/session/test-session-123');

  console.log('\n--- 4. Protected Endpoints (expect 401/403) ---');
  await testEndpoint('GET', '/compte/moi');
  await testEndpoint('GET', '/paniers/moi');
  await testEndpoint('GET', '/beneficiaires');
  await testEndpoint('GET', '/billets/moi');
  await testEndpoint('GET', '/commandes/moi');
  await testEndpoint('GET', '/notifications');
}

main().catch((err) => {
  console.error('Test execution error:', err);
  process.exitCode = 1;
});

