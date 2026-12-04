/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["xlsx", "unpdf"],
  outputFileTracingIncludes: {
    "/api/**": ["./structured.json"],
    "/*": ["./structured.json"]
  }
};

export default nextConfig;
