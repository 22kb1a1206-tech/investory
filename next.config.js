/** @type {import('next').NextConfig} */
module.exports = {
  // Externalize server‑only packages so they aren't bundled for the client
  serverExternalPackages: [
    "mongoose",
    "bcryptjs",
    "exceljs",
    "bullmq",
    "ioredis"
  ],
};
