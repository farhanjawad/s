import type { NextConfig } from "next";
import { loadEnvConfig } from "@next/env";
import path from "node:path";

const cwd = process.cwd();
const portalRoot = cwd.endsWith(path.join("apps", "portal"))
  ? cwd
  : path.resolve(cwd, "apps", "portal");
const rootDir = path.resolve(portalRoot, "../..");
loadEnvConfig(rootDir, process.env.NODE_ENV !== "production");

const nextConfig: NextConfig = {};

export default nextConfig;
