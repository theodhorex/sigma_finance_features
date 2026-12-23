import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Batas tiap jenis unggahan diperiksa di rutenya (10 MB); yang terbesar adalah pemulihan cadangan (90 MB).
    proxyClientMaxBodySize: "100mb",
  },
};

export default nextConfig;
