import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Data functions use Next's cache directives; in unit tests they run uncached.
      "next/cache": fileURLToPath(new URL("./test/next-cache-stub.ts", import.meta.url)),
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    // Each test file gets a fresh in-memory database, seeded with the sample catalog.
    env: { DATABASE_URL: ":memory:" },
  },
});
