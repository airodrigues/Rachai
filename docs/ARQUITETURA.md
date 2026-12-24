# Arquitetura — Rachaí

PWA de rateio de contas entre amigos e família, rodando como monólito web + API na Cloudflare (`rachai/`).

## Stack
- **Frontend:** React 19, Vite 8, React Router 8, TanStack Query 5, `vite-plugin-pwa` (Workbox).
- **Backend:** Hono sobre Cloudflare Workers, Drizzle ORM, Durable Object (`LiveSplit`).
- **Banco / Armazenamento / IA:** Cloudflare D1 (`rachai`), R2 (`rachai-recibos`), Workers AI (`RECEIPT_MODEL`).

## Mapa de pastas (`d:\IA\SplitWise\rachai`)
- `src/shared/` — regras puras compartilhadas (dinheiro, divisão, saldos, categorias, avatares, schemas Zod, Pix, WhatsApp, pulso).
- `src/worker/` — API Hono (`routes/`), auth (`auth/`), schema D1 (`db/`), livro-razão e helpers (`lib/`), Durable Object (`live/`).
- `src/app/` — SPA React (`routes/`, `shell/`, `ui/`, `styles/`, `layout.ts`, `tema.ts`, `queries.ts`, `offline.tsx`).
- `public/` — sprites de avatares (`turma-1.webp`, `turma-2.webp`), ícones PWA e `push-sw.js`.
- `drizzle/` — migrações SQL do D1.
- `test/` — testes Vitest (`shared/` e `worker/` rodando em pool Cloudflare Workers local).
- `scripts/` — utilitários (`vapid.mjs`, `admin-code.mjs`).

## Bindings (`rachai/wrangler.jsonc`)
- `DB` (D1 `rachai`), `RECEIPTS` (R2 `rachai-recibos`), `AI`, `LIVE` (Durable Object `LiveSplit`), cron diário `0 9 * * *`.

> Pastas `rea/`, `tools/`, `analysis/` e `*.apk` na raiz são material legado de pesquisa, ignorado pelo `.gitignore`, e não fazem parte do app.
