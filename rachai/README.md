# Rachaí

PWA para dividir contas entre família e amigos. Roda inteiro na Cloudflare: um Worker (API em Hono + app React), banco D1, fotos de recibo no R2 e divisão ao vivo num Durable Object.

O desenho está em `../docs/superpowers/specs/` e os planos de cada fase em `../docs/superpowers/plans/`. A identidade visual está explicada em `../docs/design/rachai-identidade.md`.

## Rodar no computador

Precisa de Node.js 22 ou mais novo.

```
npm install
copy .dev.vars.example .dev.vars
npm run db:migrate:local
npm run dev
```

Abra `http://localhost:5173`. Na primeira vez o app pede o **código de instalação**: é o valor de `SETUP_TOKEN` no arquivo `.dev.vars`. Com ele você cria a sua conta (a do dono) e depois convida as outras pessoas pela aba Amigos.

Banco, recibos e sessões ao vivo ficam em `.wrangler/state`, só nesta máquina. Apagar essa pasta zera tudo.

## Testes

```
npm test
npm run typecheck
```

Os testes rodam dentro do runtime do Workers, com D1, R2 e Durable Object locais.

## O que só funciona com HTTPS

Em `http://localhost` dá para usar quase tudo no navegador do computador. Precisam de HTTPS (ou seja, do app publicado) para serem testados no celular: instalar na tela inicial, o seletor de contatos da agenda (Chrome no Android), o service worker e a divisão ao vivo entre dois aparelhos.

## Publicar na Cloudflare

Nada disto foi executado; são os passos para quando você quiser publicar em `rachai.maonarodaweb.com.br`.

0. O R2 precisa estar ativado na conta (painel da Cloudflare, menu R2). Em 2026-11-30 ele **não estava** na conta usada neste projeto. Se não quiser ativar, apague a linha `r2_buckets` do `wrangler.jsonc`: tudo funciona, menos a foto do recibo.
1. Crie o banco e o bucket:
   ```
   npx wrangler d1 create rachai
   npx wrangler r2 bucket create rachai-recibos
   ```
2. Em `wrangler.jsonc`, troque `database_id` pelo id que o primeiro comando devolveu e acrescente o domínio:
   ```
   "routes": [{ "pattern": "rachai.maonarodaweb.com.br", "custom_domain": true }]
   ```
3. Defina o código de instalação (escolha um valor longo e guarde):
   ```
   npx wrangler secret put SETUP_TOKEN
   ```
4. Aplique as migrações no banco publicado e publique:
   ```
   npm run db:migrate:remote
   npm run deploy
   ```
5. Abra o endereço, crie a sua conta com o código de instalação e convide as pessoas.
6. Depois de criar a sua conta, apague o código: `npx wrangler secret delete SETUP_TOKEN`. Enquanto ele existir, quem o descobrir pode trocar a senha do dono. Recoloque só se precisar recuperar o acesso.

**Senha e limite de CPU.** A senha é protegida com PBKDF2 de 100 mil iterações (`PBKDF2_ITERS` no `wrangler.jsonc`). No desenvolvimento local o limite de CPU do Workers não é aplicado, então isso só se confirma publicado: se o login falhar por tempo de CPU no plano gratuito, reduza `PBKDF2_ITERS` e publique de novo (as senhas já criadas continuam valendo, porque cada uma guarda o número de iterações usado).

Se você esquecer a senha do dono, há uma saída de emergência: `POST /api/setup/recover` com `{ "token": "<SETUP_TOKEN>", "password": "<senha nova>" }`.

## Estrutura

- `src/shared/` — regras puras, usadas pela API e pelo app: dinheiro, divisão, saldos, divisão por itens, recorrência, celular, CSV, WhatsApp, fila offline.
- `src/worker/` — API (`routes/`), autenticação (`auth/`), esquema do banco (`db/`), livro-razão (`lib/ledger.ts`), Durable Object da divisão ao vivo (`live/`).
- `src/app/` — telas (`routes/`), componentes (`ui/`), estilos (`styles/`), textos (`strings.ts`).
- `drizzle/` — migrações SQL.
- `test/` — testes das regras (`shared/`) e da API (`worker/`).
