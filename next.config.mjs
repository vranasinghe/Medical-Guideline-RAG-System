import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Pin the workspace root to this project (a stray lockfile exists in $HOME).
  outputFileTracingRoot: __dirname,
  // _legacy holds the old Express prototype; never let Next try to compile it.
  outputFileTracingExcludes: {
    '*': ['./_legacy/**/*'],
  },
};

export default nextConfig;
