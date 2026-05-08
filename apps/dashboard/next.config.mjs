/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // permettiamo a `@lgt/shared` (TS workspace) di essere transpilato da Next
  transpilePackages: ['@lgt/shared'],
  experimental: {
    serverActions: { bodySizeLimit: '5mb' }, // CSV upload via server action
  },
  // I file in @lgt/shared usano gli import con suffix .js (NodeNext-style).
  // Webpack di default non li risolve ai .ts: questo alias mappa .js → [.js, .ts].
  webpack: (config) => {
    config.resolve.extensionAlias = {
      '.js': ['.js', '.ts'],
      '.jsx': ['.jsx', '.tsx'],
      '.mjs': ['.mjs', '.mts'],
    };
    return config;
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
