# Rachaí — Fase 4: Divisão ao vivo — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (modo nativo). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lançar os itens de uma conta, compartilhar por link e QR, cada pessoa marcar o que consumiu em tempo real e fechar numa despesa dividida por itens.

**Architecture:** A regra de divisão por itens é função pura (`src/shared/itemized.ts`). Cada sessão vive num Durable Object (`LiveSplit`) que guarda o estado e o transmite por WebSocket; marcar item também funciona por HTTP, para quando o WebSocket não conecta. Ao fechar, o Worker valida, calcula e grava uma despesa normal no D1 com `split_type = itemized`.

**Spec:** `docs/superpowers/specs/2026-11-30-pwa-divisao-de-despesas-design.md` (seção 7.9)

## Global Constraints

- Tudo das fases anteriores continua valendo.
- Participantes são fixados na criação: membros do grupo, ou quem cria mais os amigos escolhidos. Decisão: quem não tem conta entra como placeholder adicionado por quem criou, que marca os itens por ela (a spec previa convidado digitando o nome; isto cobre o mesmo caso sem sessão anônima).
- Item marcado por várias pessoas é dividido igual entre elas; ajustes (taxa, gorjeta, desconto) são rateados na proporção do subtotal de cada pessoa.
- Só quem criou fecha. Item sem dono impede o fechamento.
- Sessão não fechada expira em 24 horas.

## Review Focus

1. Item sem ninguém marcado ao fechar: recusa dizendo quais itens.
2. Total com centavos que não dividem: a soma das partes é exatamente o total, com ajustes incluídos.
3. Desconto maior que o subtotal: recusa.
4. Quem não é participante não vê nem altera a sessão.
5. Fechar duas vezes não cria duas despesas.

---

### Task 1: `src/shared/itemized.ts`

- `type BillItem = { id: string; name: string; amountMinor: number; claimedBy: string[] }`
- `type BillAdjustment = { id: string; name: string; amountMinor: number }` (negativo = desconto)
- `billTotal(items, adjustments): number`
- `computeItemized(items, adjustments): { ok: true; owed: Record<string, number>; total: number } | { ok: false; error: "empty" | "unclaimed" | "negative_total"; itemIds?: string[] }`

- [x] Testes dos itens 1 a 3. Implementar.

### Task 2: Durable Object e API

- `LiveSplit` (SQLite), binding `LIVE`. Estado: título, moeda, grupo, criador, pagador, data, itens, ajustes, participantes, `closedExpenseId`.
- `POST /api/live`, `GET /api/live/:id`, `GET /api/live/:id/ws`, `POST /api/live/:id/claim`, `POST /api/live/:id/people`, `POST /api/live/:id/close`.

- [x] Testes dos itens 4 e 5 e do fluxo completo por HTTP. Implementar.

### Task 3: Telas

- Criar sessão (itens e ajustes), tela da sessão (marcar, totais por pessoa, compartilhar por link, QR e WhatsApp, fechar).

- [x] Conferir no navegador, com duas abas marcando ao mesmo tempo.
