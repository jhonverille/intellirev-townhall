import path from "node:path";
import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Builds plain files into out/, so any free web host can serve the app. Nothing in it needs
  // a server: the browser talks to Supabase, and the database rules protect the data.
  output: "export",
  images: { unoptimized: true },
  // Pin the project root for build tracing. Without this Next 15 may pick a parent
  // directory when it finds another lockfile higher up (e.g. in the user's home).
  outputFileTracingRoot: path.dirname(fileURLToPath(import.meta.url)),
};

export default nextConfig;
