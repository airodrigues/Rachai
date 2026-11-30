import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest(async () => {
      const migrations = await readD1Migrations(path.join(import.meta.dirname, "drizzle"));
      return {
        wrangler: { configPath: "./wrangler.jsonc" },
        miniflare: {
          bindings: {
            TEST_MIGRATIONS: migrations,
            SETUP_TOKEN: "test-setup-token",
            PBKDF2_ITERS: "1000",
            // resposta fixa no lugar do modelo de visão, para testar a rota sem rede
            TEST_RECEIPT_REPLY:
              '```json\n{"merchant":"Padaria Central","date":"28/11/2026","total":25.5,"items":[{"name":"Pão","amount":10},{"name":"Café","amount":15.5}],"adjustments":[]}\n```',
          },
        },
      };
    }),
  ],
  test: {
    include: ["test/**/*.test.ts"],
    setupFiles: ["./test/worker/setup.ts"],
  },
});
