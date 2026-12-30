const nextJest = require("next/jest");
const config = nextJest({ dir: "./" });
module.exports = config({ testEnvironment: "jest-environment-jsdom", setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"], testMatch: ["<rootDir>/tests/**/*.test.tsx"], moduleNameMapper: { "^@/(.*)$": "<rootDir>/$1" } });
