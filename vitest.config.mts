import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    // Server-side logic only for now. Add jsdom + React Testing Library when
    // component tests are needed (see node_modules/next/dist/docs/app/guides/testing/vitest.md).
    environment: "node",
    include: ["**/*.test.ts"],
    exclude: ["node_modules/**", ".next/**"],
  },
});
