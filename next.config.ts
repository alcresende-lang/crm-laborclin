import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Importação = 1 arquivo por competência (~1,3 MB no CSV real). 8 MB dá
      // folga p/ o multipart e mantém-se sob o teto de ~4,5 MB da Vercel.
      // Se um mês passar de ~4 MB, migrar o parse para o browser.
      bodySizeLimit: "8mb",
    },
  },
};

export default nextConfig;
