import type { NextConfig } from "next";
import { loadEnvConfig } from "@next/env";
import path from "node:path";

const cwd = process.cwd();
const appRoot = cwd.endsWith(path.join("apps", "teacher"))
  ? cwd
  : path.resolve(cwd, "apps", "teacher");
const rootDir = path.resolve(appRoot, "../..");
loadEnvConfig(rootDir, process.env.NODE_ENV !== "production");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  outputFileTracingRoot: rootDir,
  turbopack: { root: rootDir },
};

export default nextConfig;
