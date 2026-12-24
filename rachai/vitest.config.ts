import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest(async () => {
      const migrations = await readD1Migrations(path.join(import.meta.dirname, "drizzle"));
      return {
        wrangler: { configPath: "./wrangler.jsonc" },
        // os testes nunca falam com a Cloudflare: o modelo de visão é trocado por TEST_RECEIPT_REPLY
        remoteBindings: false,
        miniflare: {
          bindings: {
            TEST_MIGRATIONS: migrations,
            SETUP_TOKEN: "test-setup-token",
            PASSKEY_ORIGIN: "https://rachai.test",
            PBKDF2_ITERS: "1000",
            // par de chaves só dos testes (gerado com scripts/vapid.mjs; não vale em lugar nenhum)
            VAPID_PUBLIC_KEY: "BA14uBtyLLvW96ehMxvJ_NHUafBNTlLeBBMt4Edr1Mc6sfFxnQp91Ojd3Cy3ZxDUlZYT6vOmLAsguZZQVXrdkQk",
            VAPID_PRIVATE_KEY: "41J9UaxmqQcEnWKtjqYgz2llbR1PNgShrYJRwnpAmNI",
            VAPID_SUBJECT: "https://rachai.test",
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
