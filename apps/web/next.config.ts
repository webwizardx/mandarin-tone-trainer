import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@tone-trainer/pitch", "@tone-trainer/scoring"],
};

export default config;
