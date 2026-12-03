import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: [
    "mongoose",
    "bcryptjs",
    "exceljs",
    "bullmq",
    "ioredis",
  ],
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
