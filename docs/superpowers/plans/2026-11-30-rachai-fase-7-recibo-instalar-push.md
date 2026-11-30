# Rachaí, fase 7: leitura de recibo, botão de instalar e notificações

**Objetivo:** ler o recibo por foto (Workers AI), pôr um botão de instalar o app à vista e avisar no celular quando algo muda (Web Push).

**Spec:** `docs/superpowers/specs/2026-11-30-pwa-divisao-de-despesas-design.md` (seção 11 lista o estado).

## Restrições

- Plano gratuito do Workers: 10 ms de CPU e 50 chamadas externas por pedido; Workers AI com 10 mil neurônios grátis por dia.
- Nada é publicado sem ordem do dono. Nenhum e-mail do dono vai para serviço externo (o `VAPID_SUBJECT` é o endereço do site).
- Testes não falam com a Cloudflare (`remoteBindings: false`).

## Tarefas

### 1. Leitura de recibo

- [x] `src/shared/receipt.ts`: `normalizeReceipt(raw, currency) -> ReceiptSuggestion` (nome, data, total, itens, taxas, avisos `no_items` / `no_total` / `sum_mismatch`), `extractJson`, `RECEIPT_PROMPT`, `RECEIPT_SCHEMA`. Testes em `test/shared/receipt.test.ts`.
- [x] `src/worker/lib/receipt-reader.ts`: `readReceipt(env, bytes, mime, currency)` chama `env.AI.run(RECEIPT_MODEL, …)` com a imagem e o esquema JSON; falha vira `unavailable` (503).
- [x] `POST /api/receipts/scan?currency=` (JPEG, PNG ou WebP até 5 MB): devolve `{ suggestion }` e não grava nada. Testes de rota com `TEST_RECEIPT_REPLY`.
- [x] `ScanButton` em `src/app/ui/Receipt.tsx`. Na nova despesa preenche descrição, valor e data e anexa a foto depois de salvar; na divisão ao vivo preenche itens e taxas. O que a pessoa digitou durante a leitura não é sobrescrito.

### 2. Botão de instalar

- [x] `src/app/instalar.tsx`: guarda o `beforeinstallprompt` no carregamento do módulo; `InstallButton` abre a janela do sistema ou, sem ela, o passo a passo (iPhone: Compartilhar, Adicionar à Tela de Início); `InstallCard` na página inicial, dispensável.
- [x] Botão também na tela de entrada e na Conta.

### 3. Notificações

- [x] Migração `0003_notificacoes.sql`: tabela `push_subscriptions` (endereço único, presa à sessão).
- [x] `src/shared/activity-text.ts`: frases do feed e `activityNote(fact) -> { title, body, url, tag }`, usadas pela tela e pelo servidor.
- [x] `src/worker/lib/push.ts`: `allowedEndpoint` (só Google, Apple, Mozilla e Microsoft, em https), `subsOf` (só sessão válida), `sendToSubs` (cifra RFC 8291, assinatura VAPID reaproveitada por origem, apaga assinatura morta em 404/410, teto de 30 envios), `pushActivity` (não avisa quem fez a ação).
- [x] `recordActivity(db, fact, push?)`: envia depois da resposta (`waitUntil`); no cron, aguarda.
- [x] Rotas `GET /api/push/key`, `POST /api/push/subscribe`, `/unsubscribe`, `/test`. Sair da conta apaga a assinatura do aparelho.
- [x] `public/push-sw.js` (importado pelo service worker gerado): mostra sempre uma notificação, abre a tela certa no toque, reassina em `pushsubscriptionchange`.
- [x] `src/app/push.tsx`: seção Notificações na Conta, convite na página inicial, `usePushSync` no `AppShell`.
- [x] `scripts/vapid.mjs` (`npm run push:keys`), `VAPID_SUBJECT` no `wrangler.jsonc`, chaves em `.dev.vars`.
- [x] Testes em `test/worker/push.test.ts`, incluindo decifrar a mensagem com uma implementação independente.

## O que não deu para verificar no computador

- Entrega real de notificação (precisa de permissão do navegador e de HTTPS no celular).
- Janela de instalação do Android e passo a passo no iPhone em aparelho de verdade.
- CPU no plano gratuito: cada envio de push custa perto de 1 ms (medido em Node), e a leitura de recibo converte a foto para base64 dentro do Worker.
