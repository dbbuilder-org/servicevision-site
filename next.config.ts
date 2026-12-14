import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // www.servicevisionai.com served the same pages as the apex with a 200; send it to the apex instead
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.servicevisionai.com" }],
        destination: "https://servicevisionai.com/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
