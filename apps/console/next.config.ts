import type { NextConfig } from "next";
import { loadEnvConfig } from "@next/env";
import path from "node:path";

const cwd = process.cwd();
const consoleRoot = cwd.endsWith(path.join("apps", "console"))
  ? cwd
  : path.resolve(cwd, "apps", "console");
const rootDir = path.resolve(consoleRoot, "../..");
loadEnvConfig(rootDir, process.env.NODE_ENV !== "production");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
};

export default nextConfig;
