import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // grammY uses Node APIs at runtime — keep it out of the bundler.
  serverExternalPackages: ["grammy"],
};

export default nextConfig;
