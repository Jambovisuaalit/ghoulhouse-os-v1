/** @type {import('next').NextConfig} */
const nextConfig = {
  reactCompiler: true,
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  async redirects() {
    return [
      { source: "/auth/login", destination: "/login", permanent: false },
      { source: "/auth/activate", destination: "/auth/invite?activate=true", permanent: false },
      { source: "/", destination: "/foundation", permanent: false },
      { source: "/dashboard/:path*", destination: "/foundation", permanent: false },
      { source: "/chat/:path*", destination: "/foundation", permanent: false },
      { source: "/mail/:path*", destination: "/foundation", permanent: false },
    ];
  },
};

export default nextConfig;
