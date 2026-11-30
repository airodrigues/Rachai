# Rachaí — Fase 5: Extras — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (modo nativo). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Despesa recorrente, exportação em planilha, totais do grupo com gráficos, foto do recibo e lembrete dentro do app.

**Architecture:** Datas de recorrência e geração de CSV são funções puras em `src/shared`. A recorrência roda num Cron Trigger diário. O recibo fica no R2, servido pela API só a quem pode ver a despesa.

**Spec:** `docs/superpowers/specs/2026-11-30-pwa-divisao-de-despesas-design.md` (seções 5 e 8, fase 5)

## Global Constraints

- Tudo das fases anteriores continua valendo.
- A despesa recorrente é a própria despesa original: ela guarda o intervalo e a próxima data; cada ocorrência gerada é uma cópia com `repeat_of` apontando para ela e `guid` derivado da data, para nunca duplicar.
- Recorrência mensal mantém o dia original e encosta no fim do mês quando ele não existe (31 → 30 de novembro → 31 de dezembro).
- CSV com `;`, BOM e CRLF (abre direto no Excel em português); célula que começa com `=`, `+`, `-` ou `@` ganha apóstrofo, para não virar fórmula.
- Recibo: só imagem, até 5 MB, reduzida no navegador antes de enviar.

## Fora desta fase (registrado, não feito)

- Conversão de moeda: depende de uma fonte de taxas ainda não escolhida.

## Review Focus

1. Recorrência rodando duas vezes no mesmo dia, ou depois de dias parada: gera cada ocorrência uma única vez, e todas as atrasadas.
2. Despesa recorrente excluída: para de gerar.
3. Descrição com `;`, aspas ou quebra de linha no CSV: a planilha continua alinhada.
4. Recibo de despesa alheia: 404.
5. Arquivo que não é imagem ou grande demais: recusa clara.

---

### Task 1: `src/shared/recurrence.ts` e `src/shared/csv.ts`

- `nextOccurrence(dateISO: string, interval: RepeatInterval, anchorDay: number): string`
- `dueOccurrences(nextISO: string, todayISO: string, interval, anchorDay, max = 36): { dates: string[]; next: string }`
- `toCsv(rows: (string | number)[][]): string`

- [x] Testes (fim de mês, 29 de fevereiro, atraso de vários períodos; escapes do CSV). Implementar.

### Task 2: API

- `expenseInputSchema` ganha `repeatInterval`; `ExpenseDto` ganha `repeatInterval`, `nextRepeatDate`, `repeatOf`, `hasReceipt`.
- `runRecurrences(env, todayISO)` chamado pelo `scheduled`.
- `GET /api/groups/:id/export.csv`, `GET /api/friends/:id/export.csv`, `GET /api/groups/:id/totals`.
- `PUT|GET|DELETE /api/expenses/:id/receipt`.
- `POST /api/friends/:id/remind`.

- [x] Testes dos itens 1 a 5. Implementar.

### Task 3: Telas

- Formulário de despesa: repetir. Detalhe: recorrência, recibo. Grupo: totais e exportar. Amigo: exportar, avisar no app.

- [x] Conferir no navegador.
