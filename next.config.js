function extractOrigin(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    return new URL(rawUrl.trim()).origin;
  } catch {
    return '';
  }
}

function buildContentSecurityPolicy() {
  const isDev = process.env.NODE_ENV === 'development';
  const apiOrigins = Array.from(
    new Set(
      [
        extractOrigin(process.env.NEXT_APP_BASE_URL),
        extractOrigin(process.env.NEXT_PUBLIC_API_URL),
      ].filter(Boolean)
    )
  );
  const frontOrigin = extractOrigin(process.env.NEXT_PUBLIC_FRONT_URL);
  const isHttpsFront = frontOrigin.startsWith('https://');

  const imgSources = [
    "'self'",
    'data:',
    'blob:',
    'https://ui-avatars.com',
    'https://api.qrserver.com',
    'https://flagcdn.com',
    'https://www.gstatic.com',
    'https://www.google.com',
    ...apiOrigins,
  ].join(' ');

  const mediaSources = ["'self'", 'blob:', ...apiOrigins].join(' ');

  const directives = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' https://www.google.com https://www.gstatic.com${isDev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    `img-src ${imgSources}`,
    `media-src ${mediaSources}`,
    "connect-src 'self' https://www.google.com https://www.gstatic.com https://fcmregistrations.googleapis.com https://firebaseinstallations.googleapis.com https://*.googleapis.com",
    "frame-src https://www.google.com https://recaptcha.google.com https://www.gstatic.com",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];

  if (isHttpsFront && !isDev) {
    directives.push('upgrade-insecure-requests');
  }

  return directives.join('; ');
}

const cspHeaderName =
  process.env.CSP_REPORT_ONLY === 'true'
    ? 'Content-Security-Policy-Report-Only'
    : 'Content-Security-Policy';

const securityHeaders = [
  {
    key: cspHeaderName,
    value: buildContentSecurityPolicy(),
  },
  {
    key: 'X-Frame-Options',
    value: 'DENY',
  },
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=()',
  },
];

const nextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,

  env: {
    NEXT_APP_BASE_URL: process.env.NEXT_APP_BASE_URL || process.env.NEXT_PUBLIC_API_URL || '',
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    forceSwcTransforms: false,
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ];
  },
};

module.exports = nextConfig;
