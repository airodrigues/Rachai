# Rachaí — Fase 6: PWA avançado — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (modo nativo).

**Goal:** Ler sem rede o que já foi visto e lançar despesa sem conexão, com envio automático depois.

**Architecture:** O cache de consultas (TanStack Query) é gravado no IndexedDB e restaurado antes da primeira tela. Despesa nova que falha por falta de rede entra numa fila no aparelho; a regra da fila é função pura (`src/shared/outbox.ts`) e o `guid` da despesa garante que reenviar não duplica.

**Spec:** `docs/superpowers/specs/2026-11-30-pwa-divisao-de-despesas-design.md` (seção 7.6)

## Feito

- [x] `src/shared/outbox.ts`: `enqueue`, `flush` (para na falha de rede; descarta e devolve o que a API recusou). Testes em `test/shared/outbox.test.ts`.
- [x] `src/app/offline.tsx`: cache persistido por 7 dias, limpo ao sair da conta; `useOutbox` (tenta ao abrir, ao voltar a rede e a cada 30 s); aviso de "sem conexão" e de despesas esperando.
- [x] Formulário de despesa: criação sem rede vai para a fila. Edição, acerto e divisão ao vivo continuam exigindo conexão.
- [x] Conferido no navegador com falha de rede simulada: 1 despesa na fila, aviso na tela, envio único ao reconectar.

## Não feito nesta fase (registrado)

- **Push.** Web Push exige chaves VAPID e cifragem da mensagem no Worker; não foi implementado. Hoje as novidades chegam pela aba Atividade (consultada a cada minuto) e os lembretes saem pelo WhatsApp.
- **Leitura automática de recibo (OCR).** Depende de um serviço de OCR ou modelo de visão a escolher. A foto do recibo é anexada e a divisão por itens é digitada.
- **Conversão de moeda.** Depende de uma fonte de taxas a escolher. Saldos ficam separados por moeda.
- **Fila offline para edição, exclusão e acerto.** Só a criação de despesa entra na fila.
