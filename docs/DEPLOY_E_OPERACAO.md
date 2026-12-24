# Deploy e Operação — Rachaí

O repositório privado [airodrigues/Rachai](https://github.com/airodrigues/Rachai) usa a branch `main`. A raiz do Git fica um nível acima da pasta do aplicativo.

Todos os comandos abaixo são executados em `d:\IA\SplitWise\rachai`.

## Desenvolvimento e Testes
- `npm run dev` — servidor Vite + Worker local (`.wrangler/state`).
- `npm run typecheck` — `tsc -b`.
- `npm test` — `vitest run` (26 arquivos, 304 testes em pool Workers local com D1/R2/DO simulados, IA e Push mockados).
- `npm run build` — gera bundle Worker + cliente PWA em `dist/`.
- `npm run db:migrate:local` / `npm run db:migrate:remote` — aplica migrações Drizzle no D1.

## Produção (Cloudflare Workers)
- **URL:** `https://rachai.maonarodaweb.com.br` (Worker `rachai`, conta `Alexandre.iglesias@gmail.com`).
- **Publicação:** `npx wrangler deploy --dry-run` para validar e `npm run deploy` (`vite build && wrangler deploy`) para publicar.
- **Verificação pós-deploy:** `GET https://rachai.maonarodaweb.com.br/api/health` → `200 {"ok":true,"db":true}`.

## Variáveis e Segredos
- `wrangler.jsonc`: `ADMIN_GROUP_ACCESS`, `PASSKEY_ORIGIN`, `PBKDF2_ITERS`, `RECEIPT_MODEL`, `VAPID_SUBJECT`.
- Segredos (não versionados; cópia local em `.prod.vars`): `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (gerados via `npm run push:keys`).
