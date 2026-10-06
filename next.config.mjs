import path from "node:path";
import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The app never uses next/image. Turning the optimizer off shrinks the attack
  // surface of /_next/image, which has had several advisories.
  images: { unoptimized: true },
  // Pin the project root for build tracing. Without this Next 15 may pick a parent
  // directory when it finds another lockfile higher up (e.g. in the user's home).
  outputFileTracingRoot: path.dirname(fileURLToPath(import.meta.url)),
};

export default nextConfig;
