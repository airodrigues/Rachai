# Rachaí — Fase 1: Fundação — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (modo nativo, na própria sessão). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App instalável com conta do dono, login por celular e senha, convite por link de WhatsApp e a casca de navegação com a identidade visual do Rachaí.

**Architecture:** Um Worker Cloudflare serve a API Hono em `/api/*` e a SPA React como assets estáticos. Dados no D1 via Drizzle. Regras puras em `src/shared`, usadas pela API e pelo app.

**Tech Stack:** Vite + `@cloudflare/vite-plugin`, React, React Router (SPA), TanStack Query, Hono, Drizzle ORM (D1), Zod, `vite-plugin-pwa`, Vitest + `@cloudflare/vitest-pool-workers`, CSS puro com tokens.

**Spec:** `docs/superpowers/specs/2026-11-30-pwa-divisao-de-despesas-design.md`

## Global Constraints

- Código do app em `rachai/` (subpasta), para `tsc` e `vitest` não varrerem `rea/`, `tools/` e `analysis/`. Repositório git na raiz `D:\IA\SplitWise`, ignorando `*.apk`, `rea/`, `tools/`, `analysis/`, `node_modules/`, `.wrangler/`, `dist/`, `.dev.vars`.
- Versões exatas fixadas no `package.json` depois que o esqueleto rodar. `vitest` na linha 4.1.x (exigência do `@cloudflare/vitest-pool-workers`).
- Chaves primárias: `TEXT` com `crypto.randomUUID()`. Datas: inteiro, milissegundos desde a época.
- Toda tabela editável tem `created_at`, `updated_at`, `version` (inteiro, começa em 1).
- `users.phone` é único e **anulável** (placeholders só com nome e convidados da divisão ao vivo não têm número).
- Dinheiro sempre em unidades mínimas inteiras. Nenhum `float` para valor.
- Interface só em pt-BR; todo texto visível em `src/app/strings.ts`.
- Nada do APK: nomes, ícones, categorias e textos são próprios.
- Nenhum deploy, criação de D1 remoto ou domínio sem ordem explícita do dono. Domínio previsto: `rachai.maonarodaweb.com.br`.
- Nada de roxo genérico; direção visual pela skill `frontend-design`, tokens gravados em `src/app/styles/tokens.css`.

## Review Focus

1. Celular digitado em formato diferente do cadastrado (com 0, sem 55, sem o nono dígito) deve cair na mesma pessoa, nunca duplicar.
2. Link de convite aberto duas vezes ou depois de vencido: recusa clara, sem criar sessão.
3. Senha errada repetida: bloqueio temporário; login certo durante o bloqueio também é recusado.
4. Requisição a `/api/*` sem sessão: 401 em JSON, nunca o HTML da SPA.
5. Instalação `/setup` chamada quando já existe dono, ou com token errado: recusa.

---

### Task 1: Esqueleto que anda

**Files:** `.gitignore`, `rachai/package.json`, `rachai/wrangler.jsonc`, `rachai/vite.config.ts`, `rachai/vitest.config.ts`, `rachai/tsconfig*.json`, `rachai/index.html`, `rachai/src/worker/index.ts`, `rachai/src/worker/db/schema.ts`, `rachai/src/app/main.tsx`, `rachai/drizzle.config.ts`, `rachai/test/worker/health.test.ts`, `rachai/test/shared/smoke.test.ts`

**Produces:** `GET /api/health` → `{ ok: true, db: true }` (faz `SELECT 1` no D1 pelo Drizzle); binding D1 `DB`; scripts `dev`, `build`, `test`, `typecheck`, `db:generate`, `db:migrate:local`.

- [x] `git init` na raiz e `.gitignore`.
- [x] Instalar dependências; ler a documentação instalada de `@cloudflare/vite-plugin`, `@cloudflare/vitest-pool-workers`, `vite-plugin-pwa` e `react-router` antes de configurar.
- [x] Teste `health.test.ts`: `GET /api/health` responde 200 com `{ ok: true, db: true }`. Rodar e ver falhar.
- [x] Implementar rota, config do Worker (assets com SPA fallback, `/api/*` sempre no Worker), página React mínima.
- [x] `npm test`, `npm run typecheck`, `npm run build` passam; `npm run dev` serve a página e a rota.
- [x] Fixar versões exatas. Commit.

### Task 2: Normalização de celular

**Files:** `rachai/src/shared/phone.ts`, `rachai/test/shared/phone.test.ts`

**Produces:**
- `normalizePhone(input: string, defaultCountry?: string): string | null` — E.164 ou `null` se inválido. País padrão `"55"`.
- `formatPhone(e164: string): string` — exibição, ex. `+55 (11) 98765-4321`.
- `whatsappNumber(e164: string): string` — só dígitos, para `wa.me`.

- [x] Teste em tabela. Todos estes resultam em `+5511987654321`: `11987654321`, `(11) 98765-4321`, `011987654321`, `5511987654321`, `+55 11 98765-4321`, `1187654321` (celular antigo sem o nono dígito: 8 dígitos após o DDD começando em 6–9 ganham o 9). Fixo `1132654321` → `+551132654321` (não ganha 9). Internacional `+1 415 555 2671` → `+14155552671`. Inválidos → `null`: `""`, `123`, `abc`, `99999999999999999`.
- [x] Implementar. Rodar. Commit.

### Task 3: Esquema e migração 1

**Files:** `rachai/src/worker/db/schema.ts`, `rachai/drizzle/0000_*.sql`, `rachai/test/worker/setup.ts`

**Produces (tabelas):**
- `users(id, phone UNIQUE NULL, name, password_hash NULL, password_salt NULL, password_iters NULL, registration_status 'confirmed'|'invited'|'dummy', is_owner, default_currency DEFAULT 'BRL', avatar_key NULL, failed_logins DEFAULT 0, locked_until NULL, created_by NULL, created_at, updated_at, version)`
- `sessions(id /* hash do token */, user_id, created_at, expires_at)`
- `invites(id, token_hash UNIQUE, user_id /* alvo */, created_by, kind 'invite'|'reset', expires_at, used_at NULL, created_at)`
- `friendships(id, user_a, user_b, created_at)` com `user_a < user_b` e UNIQUE no par.

- [x] Gerar a migração com drizzle-kit; os testes do Worker aplicam as migrações antes de rodar.
- [x] Teste: inserir dois usuários sem telefone funciona; dois com o mesmo telefone falha. Commit.

### Task 4: Senha, sessão e instalação

**Files:** `rachai/src/worker/auth/password.ts`, `rachai/src/worker/auth/session.ts`, `rachai/src/worker/auth/middleware.ts`, `rachai/src/worker/routes/setup.ts`, `rachai/src/worker/routes/auth.ts`, `rachai/src/worker/routes/me.ts`, `rachai/src/shared/schemas.ts`, testes em `rachai/test/worker/`

**Produces:**
- `hashPassword(password, iters): Promise<{hash, salt, iters}>`, `verifyPassword(password, {hash, salt, iters}): Promise<boolean>` — PBKDF2-SHA256, iterações vindas de `env.PBKDF2_ITERS` (padrão 100000; conferir o teto do runtime na documentação).
- Cookie `rachai_session`: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` quando a requisição é https, 30 dias. No banco fica só o SHA-256 do token.
- `requireUser` (middleware Hono): põe `c.var.user`; sem sessão → 401 `{ error: "unauthorized" }`.
- Rotas: `GET /api/setup/status` → `{ needsSetup }`; `POST /api/setup {token,name,phone,password}` (exige `env.SETUP_TOKEN`, só enquanto não há dono); `POST /api/auth/login {phone,password}`; `POST /api/auth/logout`; `GET /api/me`; `PATCH /api/me {name?,defaultCurrency?}`; `POST /api/me/password {current,next}`.
- Bloqueio: 5 erros seguidos → 15 minutos. Senha mínima de 6 caracteres.
- Escritas (não GET) exigem cabeçalho `Origin` igual ao host, quando presente.
- Formato de erro: `{ error: string, message?: string }` com códigos `unauthorized`, `invalid`, `forbidden`, `not_found`, `conflict`, `locked`.

- [x] Testes: instalação cria dono e sessão; segunda instalação → 403; token errado → 403; login com `(11) 98765-4321` entra na conta cadastrada como `11987654321`; senha errada 5× → `locked`, e a senha certa segue recusada; `/api/me` sem cookie → 401 JSON; troca de senha exige a atual.
- [x] Implementar. Rodar. Commit.

### Task 5: Pessoas e convites

**Files:** `rachai/src/worker/routes/people.ts`, `rachai/src/worker/routes/invites.ts`, `rachai/src/shared/invite-text.ts`, testes

**Produces:**
- `POST /api/people {name, phone?}` → cria placeholder (`dummy`) e amizade com quem criou; se o telefone já existe, reaproveita a pessoa e só cria a amizade. Resposta `{ person, created: boolean }`.
- `GET /api/people` → amigos de quem está logado.
- `POST /api/people/:id/invite` → `{ url, whatsappUrl, kind }`. Para `dummy`/`invited` gera convite; para `confirmed` gera redefinição de senha, **permitida só ao dono ou a quem criou aquela pessoa**. Exige que o alvo tenha telefone. Validade: convite 7 dias, redefinição 1 hora. Uso único.
- `GET /api/invites/:token` → `{ name, phoneMasked, kind }` ou 404/410.
- `POST /api/invites/:token/accept {password, name?}` → define senha, `confirmed`, marca usado, cria sessão.
- `inviteMessage(kind, inviterName, url): string` — texto pt-BR do WhatsApp.

- [x] Testes: convite aceito loga a pessoa e mantém o mesmo `id`; token usado → 410; vencido → 410; redefinição pedida por terceiro → 403; pessoa sem telefone → 400; telefone repetido em formato diferente reaproveita.
- [x] Implementar. Rodar. Commit.

### Task 6: Identidade visual e casca do app

**Files:** `rachai/src/app/styles/tokens.css`, `rachai/src/app/styles/base.css`, `rachai/src/app/ui/*` (Button, Field, PhoneField, Sheet, Avatar, Toast, EmptyState, AppShell), `rachai/src/app/strings.ts`, `rachai/src/app/api.ts`, `rachai/src/app/routes/*` (Setup, Login, Invite, Friends, Groups, Activity, Account), `rachai/public/icon.svg`

**Consumes:** rotas das tasks 4 e 5.

- [x] Invocar a skill `frontend-design` antes da primeira tela; gravar a direção em `tokens.css` (cores claro/escuro, tipografia, raios, espaçamentos).
- [x] `api.ts`: `api<T>(path, init?)` que lança `ApiError { status, code, message }`; hooks TanStack Query por recurso.
- [x] Telas: instalação (só se `needsSetup`), login, aceitar convite, e a casca com quatro áreas (Amigos, Grupos, Atividade, Conta). Abas embaixo no celular, barra lateral a partir de 900 px. Conta: nome, moeda padrão, troca de senha, sair.
- [x] Em Amigos: adicionar pessoa (nome e celular) e botão "convidar pelo WhatsApp" que abre `whatsappUrl`. As demais áreas mostram estado vazio.
- [x] Conferir no navegador em 375 px e 1280 px, claro e escuro. Commit.

### Task 7: PWA

**Files:** `rachai/vite.config.ts`, `rachai/public/*` (ícones gerados a partir de `icon.svg`), `rachai/src/app/pwa.ts`

- [x] Manifesto: nome `Rachaí`, `display: standalone`, `lang: pt-BR`, `start_url: /`, cores dos tokens, ícones 192, 512 e maskable.
- [x] Service worker gerado, com `navigateFallback: /index.html` e `navigateFallbackDenylist: [/^\/api\//]`. Aviso de nova versão com botão de atualizar.
- [x] Conferir contra o build (`vite build` + preview do Worker): manifesto válido, service worker ativo, `/api/health` não é interceptado. Commit.
