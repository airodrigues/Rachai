# Rachaí — Fase 3: WhatsApp e colaboração — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (modo nativo). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ligar grupos ao WhatsApp, convidar para grupo por link e QR, e dar vida à colaboração: comentários, atividade com não lidas, notas do grupo, divisão padrão e acertar tudo.

**Architecture:** O WhatsApp entra só por links (`chat.whatsapp.com`, `wa.me`, `api.whatsapp.com/create/group`), montados por funções puras em `src/shared/whatsapp.ts`. A atividade é gravada em leque: uma linha por destinatário no momento da escrita, o que torna "não lidas" uma consulta simples.

**Spec:** `docs/superpowers/specs/2026-11-30-pwa-divisao-de-despesas-design.md` (seções 5, 7.4, 7.8)

## Global Constraints

- Tudo das fases 1 e 2 continua valendo.
- O app nunca publica nem lê nada no WhatsApp: cada envio abre o WhatsApp com o texto pronto.
- Link de convite de grupo serve a quem já tem conta; quem não tem recebe antes o convite pessoal.
- Notas do grupo usam versão própria (`whiteboard_version`); salvar sobre versão antiga dá 409.

## Review Focus

1. Link de WhatsApp colado com lixo em volta, sem `https://` ou de outro site: aceita só `chat.whatsapp.com/<código>`, normalizado.
2. Link de grupo revogado ou inexistente: 404 claro, sem entrar em grupo algum.
3. Duas pessoas salvando as notas ao mesmo tempo: a segunda recebe 409 e vê o texto novo.
4. Comentário em despesa que a pessoa não pode ver: 404.
5. "Acertar tudo" com saldo em mais de um grupo e mais de uma moeda: um acerto por contexto e moeda, e o saldo final entre os dois é zero.

---

### Task 1: `src/shared/whatsapp.ts`

- `parseWhatsappGroupLink(input: string): string | null` — devolve `https://chat.whatsapp.com/<código>`.
- `createWhatsappGroupLink(phonesE164: string[]): string` — `https://api.whatsapp.com/create/group?participants=<dígitos separados por vírgula>` (formato deduzido do APK; comportamento fora do app nativo a conferir num aparelho).
- `expenseShareText`, `reminderText`, `groupDescriptionText`, `groupInviteText`.

- [ ] Testes do item 1 do Review Focus e dos textos. Implementar.

### Task 2: Migração 3

`comments(id, expense_id, user_id, body, created_at, deleted_at)`; `activity(id, user_id /* destinatário */, actor_id, kind, expense_id, group_id, data /* JSON */, created_at, read_at)` com índice `(user_id, created_at)`.

### Task 3: API

- Atividade: `GET /api/activity`, `POST /api/activity/read`. Registrada em criação, edição, exclusão e restauração de despesa, acerto, comentário, criação de grupo e entrada de membro.
- Comentários: `GET|POST /api/expenses/:id/comments`, `DELETE /api/comments/:id` (só o autor).
- Grupo: `PATCH` passa a aceitar `whatsappUrl` e `defaultSplit`; `PUT /api/groups/:id/notes {text, version}`; `POST|DELETE /api/groups/:id/invite-link`; `GET /api/group-invites/:code`; `POST /api/group-invites/:code/join`.
- `POST /api/payments/settle-all {friendId, date}`.

- [ ] Testes dos itens 2 a 5 do Review Focus. Implementar.

### Task 4: Telas

- Grupo: botão do WhatsApp, vincular e criar grupo, convidar por link e QR, notas, entrar pelo link (`/g/:code`).
- Despesa: comentários; enviar resumo pelo WhatsApp; ao salvar num grupo, opção de guardar a divisão como padrão.
- Amigo: lembrar pelo WhatsApp quando a pessoa deve; acertar tudo.
- Atividade: feed e marca de não lidas na aba.

- [ ] Conferir no navegador.
