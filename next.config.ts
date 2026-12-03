/** @type {import('next').NextConfig} */
const nextConfig = {
  // Externalize server‑only packages so they aren't bundled for the client
  serverExternalPackages: ['mongoose', 'bcryptjs', 'exceljs', 'bullmq', 'ioredis'],
};

module.exports = nextConfig;

