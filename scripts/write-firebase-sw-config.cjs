const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.join(__dirname, '..');
const envPath = path.join(rootDir, '.env');
const outPath = path.join(rootDir, 'public', 'firebase-sw-config.js');
const vendorOutDir = path.join(rootDir, 'public', 'vendor', 'firebase');

function stripQuotes(value) {
  if (!value) return '';
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function readEnv(filePath) {
  const out = {};
  if (!fs.existsSync(filePath)) return out;
  const lines = fs.readFileSync(filePath, 'utf8').split('\n');
  for (const rawLine of lines) {
    const line = rawLine.replace(/\r/g, '').trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    const val = stripQuotes(line.slice(eq + 1));
    out[key] = val;
  }
  return out;
}

function copyFirebaseSwVendorAssets() {
  const files = ['firebase-app-compat.js', 'firebase-messaging-compat.js'];
  const firebasePkgDir = path.join(rootDir, 'node_modules', 'firebase');
  fs.mkdirSync(vendorOutDir, { recursive: true });

  for (const filename of files) {
    const src = path.join(firebasePkgDir, filename);
    const dest = path.join(vendorOutDir, filename);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dest);
    } else if (!fs.existsSync(dest)) {
      console.warn(`[firebase] Fichier SDK compat introuvable : ${src}`);
    }
  }
}

const env = readEnv(envPath);

const getVal = (key) => env[key] || process.env[key] || '';

const config = {
  apiKey: getVal('NEXT_PUBLIC_FIREBASE_API_KEY'),
  authDomain: getVal('NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN'),
  projectId: getVal('NEXT_PUBLIC_FIREBASE_PROJECT_ID'),
  storageBucket: getVal('NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET'),
  messagingSenderId: getVal('NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID'),
  appId: getVal('NEXT_PUBLIC_FIREBASE_APP_ID'),
  measurementId: getVal('NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID'),
};

const body = `// Généré par scripts/write-firebase-sw-config.cjs — ne pas éditer à la main.\nself.FIREBASE_SW_CONFIG = ${JSON.stringify(config, null, 2)};\n`;

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, body, 'utf8');
copyFirebaseSwVendorAssets();

if (process.env.npm_lifecycle_event === 'predev') {
  const buildIdPath = path.join(rootDir, '.next', 'BUILD_ID');
  if (fs.existsSync(buildIdPath)) {
    const buildId = fs.readFileSync(buildIdPath, 'utf8').trim();
    if (buildId && buildId !== 'development') {
      fs.rmSync(path.join(rootDir, '.next'), { recursive: true, force: true });
      console.log('[next] Cache de build production (.next) nettoyé avant le démarrage en mode dev');
    }
  }
}

console.log('[firebase] firebase-sw-config.js et assets SDK locaux mis à jour');
