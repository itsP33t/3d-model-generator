import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        // Share pages render user-authored markdown, which may link off-site.
        // Send no referrer at all so the share token never travels with the
        // click, regardless of the visitor's browser default.
        source: "/s/:token",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ];
  },
};

export default nextConfig;
