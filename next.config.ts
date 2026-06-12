import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // O CSV mensal (~118 mil linhas × ~40 colunas) sobe inteiro para a
      // server action que faz o parse. Default do Next é 1MB — muito baixo.
      bodySizeLimit: "60mb",
    },
  },
};

export default nextConfig;
