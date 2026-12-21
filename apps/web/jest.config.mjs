// Jest com a configuração do Next (next/jest): transforma TSX pelo compilador
// do Next, simula CSS e next/font e carrega o .env. Mesma ferramenta da API.
import nextJest from "next/jest.js";

const createJestConfig = nextJest({ dir: "./" });

/** @type {import('jest').Config} */
const config = {
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  moduleNameMapper: { "^@/(.*)$": "<rootDir>/src/$1" },
  testPathIgnorePatterns: ["<rootDir>/e2e/", "<rootDir>/.next/"],
};

export default createJestConfig(config);
