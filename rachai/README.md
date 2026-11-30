# Rachaí

PWA para dividir contas entre família e amigos. Roda inteiro na Cloudflare: um Worker (API em Hono + app React), banco D1, fotos de recibo no R2, leitura de recibo pelo Workers AI, divisão ao vivo num Durable Object e notificações por Web Push.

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

**Leitura de recibo.** O botão "Ler recibo por foto" usa o Workers AI, que não roda no computador: mesmo no desenvolvimento local a foto vai para a sua conta da Cloudflare (precisa de `npx wrangler login`) e gasta da cota gratuita diária.

**Notificações.** Precisam de um par de chaves no `.dev.vars`: rode `npm run push:keys` e cole as duas linhas que ele imprime. Sem as chaves, a seção Notificações simplesmente não aparece. Para testar no computador use o app compilado, que é o que tem service worker: `npm run build`, depois `npm run preview`, abra `http://localhost:4173` no Chrome, vá em Conta, ligue as notificações e toque em "Enviar um teste".

## Testes

```
npm test
npm run typecheck
```

Os testes rodam dentro do runtime do Workers, com D1, R2 e Durable Object locais, e não falam com a Cloudflare: o modelo que lê recibos e o serviço de push são trocados por respostas fixas.

## O que só funciona com HTTPS

Em `http://localhost` dá para usar quase tudo no navegador do computador. Precisam de HTTPS (ou seja, do app publicado) para serem testados no celular: instalar na tela inicial, o seletor de contatos da agenda (Chrome no Android), o service worker, as notificações e a divisão ao vivo entre dois aparelhos. No iPhone as notificações só existem com o app instalado na tela de início (iOS 16.4 ou mais novo).

## Publicar na Cloudflare

Publicado em 2026-11-30 em `https://rachai.maonarodaweb.com.br`. Os passos abaixo ficam como registro; para publicar uma versão nova basta `npm run deploy` (e `npm run db:migrate:remote` antes, se houver migração nova). Os segredos de produção têm cópia em `.prod.vars`, que o git ignora.

0. O R2 precisa estar ativado na conta (painel da Cloudflare, menu R2); em 2026-11-30 ele foi ativado na conta usada neste projeto. Sem R2, apague a linha `r2_buckets` do `wrangler.jsonc`: tudo funciona, menos a foto do recibo.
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
   E as chaves das notificações. Gere um par novo para a produção com `npm run push:keys` e guarde as duas:
   ```
   npx wrangler secret put VAPID_PUBLIC_KEY
   npx wrangler secret put VAPID_PRIVATE_KEY
   ```
   Não troque essas chaves depois: quem já ligou as notificações teria de ligar de novo. Se o endereço do site for outro, ajuste `VAPID_SUBJECT` no `wrangler.jsonc`.
4. Aplique as migrações no banco publicado e publique:
   ```
   npm run db:migrate:remote
   npm run deploy
   ```
5. Abra o endereço, crie a sua conta com o código de instalação e convide as pessoas.
6. Depois de criar a sua conta, apague o código: `npx wrangler secret delete SETUP_TOKEN`. Enquanto ele existir, quem o descobrir pode trocar a senha do dono. Recoloque só se precisar recuperar o acesso.

**Senha e limite de CPU.** A senha é protegida com PBKDF2. O número de iterações fica em `PBKDF2_ITERS` no `wrangler.jsonc` e está em 20 mil, calibrado para o plano gratuito do Workers, que dá 10 ms de CPU por requisição: medido neste computador, 20 mil iterações levam cerca de 3,5 ms e 100 mil levam cerca de 17 ms. O limite não é aplicado no desenvolvimento local, então a confirmação só vem com o app publicado: se o login responder "Worker exceeded resource limits" (erro 1102), reduza o valor e publique de novo. No plano pago, suba para `100000`. Em qualquer mudança ninguém perde o acesso: cada senha guarda as iterações com que foi gravada e é regravada com o valor novo no próximo login.

**Notificações e limite de CPU.** Cada notificação enviada custa perto de 1 ms de CPU (medido em Node neste computador), e o envio roda depois da resposta: se o limite do plano gratuito estourar, perdem-se avisos, nunca a despesa. Há um teto de 30 envios por evento.

**Leitura de recibo e cota.** O modelo fica em `RECEIPT_MODEL` no `wrangler.jsonc`. O plano gratuito do Workers AI dá 10 mil neurônios por dia; quando a cota acaba, o botão responde que a leitura não está disponível e o resto do app segue normal.

Se você esquecer a senha do dono, há uma saída de emergência: `POST /api/setup/recover` com `{ "token": "<SETUP_TOKEN>", "password": "<senha nova>" }`.

## Estrutura

- `src/shared/` — regras puras, usadas pela API e pelo app: dinheiro, divisão, saldos, divisão por itens, recorrência, celular, CSV, WhatsApp, fila offline, leitura de recibo, frases do feed e das notificações.
- `src/worker/` — API (`routes/`), autenticação (`auth/`), esquema do banco (`db/`), livro-razão (`lib/ledger.ts`), Durable Object da divisão ao vivo (`live/`).
- `src/app/` — telas (`routes/`), componentes (`ui/`), estilos (`styles/`), textos (`strings.ts`).
- `public/push-sw.js` — a parte do service worker que mostra as notificações.
- `scripts/vapid.mjs` — gera as chaves das notificações.
- `drizzle/` — migrações SQL.
- `test/` — testes das regras (`shared/`) e da API (`worker/`).
