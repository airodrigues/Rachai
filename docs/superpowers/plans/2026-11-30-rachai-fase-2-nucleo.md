# Rachaí — Fase 2: Núcleo — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (modo nativo). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lançar despesas entre amigos e em grupos com todos os métodos de divisão (menos por itens), ver saldos por moeda e registrar acertos.

**Architecture:** As regras de divisão e de saldo são funções puras em `src/shared`, testadas isoladamente e usadas pela API (para validar e gravar) e pelo app (para mostrar o resultado enquanto a pessoa digita). O saldo nunca é gravado: é somado das `shares` na leitura.

**Tech Stack:** o mesmo da fase 1.

**Spec:** `docs/superpowers/specs/2026-11-30-pwa-divisao-de-despesas-design.md` (seções 5, 7.2, 7.3, 7.4, 7.5, 7.7)

## Global Constraints

- Tudo da fase 1 continua valendo (ids `TEXT`, datas em ms, `version`, textos em `strings.ts`, nada do APK).
- Valores em unidades mínimas inteiras. Moedas e categorias são catálogos estáticos em `src/shared` (decisão: sem tabela; a spec deixava isso a quem constrói).
- Data da despesa é texto `AAAA-MM-DD` (dia de calendário, sem fuso).
- Invariantes verificadas a cada escrita: soma do pago = custo; soma do devido = custo; todos os envolvidos pertencem ao contexto (grupo ou amizade).
- Sobra de arredondamento: maior resto primeiro; empate, ordem de id.
- Edição concorrente: toda atualização manda `version`; divergiu → 409.
- Exclusão é lógica (`deleted_at`, `deleted_by`) e pode ser desfeita.
- Entrar num grupo cria amizade com todos os membros (como no original: quem divide grupo vira amigo).

## Review Focus

1. Divisão que não fecha (percentual ≠ 100, valores exatos ≠ total, ninguém selecionado): recusa com mensagem que diz quanto falta ou sobra.
2. Total que não divide redondo (R$ 10,00 por 3): a soma das partes é exatamente o total.
3. Reenvio da mesma criação (mesmo `guid`): não duplica a despesa.
4. Duas pessoas editando a mesma despesa: a segunda recebe 409 e nada é sobrescrito.
5. Despesa excluída ou de grupo excluído não entra em nenhum saldo; restaurada, volta.

---

### Task 1: Dinheiro e catálogos — `src/shared/money.ts`, `src/shared/categories.ts`

**Produces:**
- `CURRENCIES: { code, name, symbol, decimals }[]`, `currencyOf(code)`.
- `parseMoney(input: string, code: string): number | null` — aceita `12,50`, `12.50`, `1.234,56`, `R$ 12`; devolve unidades mínimas.
- `formatMoney(minor: number, code: string): string` — `R$ 12,50` (pt-BR).
- `allocate(total: number, weights: number[]): number[]` — inteiros que somam `total`.
- `CATEGORIES: { id, name, group, icon }[]`, `categoryOf(id)`; padrão `geral`.

- [ ] Testes: `allocate(1000,[1,1,1])` → `[334,333,333]`; `allocate(100,[50,30,20])` → `[50,30,20]`; `allocate(1,[1,1])` → `[1,0]`; total 0; peso zero recebe 0. `parseMoney("1.234,56","BRL")` → `123456`; `parseMoney("12","JPY")` → `12`; inválidos → `null`. Implementar.

### Task 2: Divisão — `src/shared/split.ts`

**Produces:**
- `type SplitInput = { type: "equal"; userIds: string[] } | { type: "exact"; amounts: Record<string, number> } | { type: "percent"; percents: Record<string, number> /* centésimos de % */ } | { type: "shares"; shares: Record<string, number> /* centésimos de cota */ } | { type: "adjustment"; adjustments: Record<string, number> }`
- `computeSplit(costMinor: number, split: SplitInput): { ok: true; owed: Record<string, number> } | { ok: false; error: SplitError; diffMinor?: number }`
- `SplitError = "no_people" | "sum_mismatch" | "percent_mismatch" | "negative" | "adjustment_exceeds"`
- `validatePaid(costMinor, paid: Record<string, number>)` — mesma forma de retorno.

- [ ] Testes por método, incluindo os itens 1 e 2 do Review Focus. Implementar.

### Task 3: Saldos — `src/shared/balances.ts`

**Produces:**
- `type ShareRow = { expenseId: string; userId: string; paid: number; owed: number }`
- `expenseDebts(shares: ShareRow[]): Debt[]` com `Debt = { from, to, amount }` — líquido por pessoa, devedores casados com credores em ordem de id.
- `sumDebts(debts: Debt[]): Debt[]` — soma par a par e compensa os dois sentidos.
- `netByUser(shares: ShareRow[]): Record<string, number>`
- `simplifyDebts(net: Record<string, number>): Debt[]` — guloso: maior devedor paga ao maior credor.

- [ ] Testes: despesa com 1 pagador e 3 devedores; 2 pagadores; compensação A→B e B→A; simplificação preserva o líquido de cada um e usa no máximo n−1 pagamentos. Implementar.

### Task 4: Esquema e migração 2

`groups`, `group_members`, `expenses`, `shares` conforme a spec 7.3, mais `expenses.guid UNIQUE`, `expenses.is_payment`, `expenses.split_type`, `expenses.split_input` (JSON), e os campos de recorrência já presentes (`repeat_interval` padrão `never`, `next_repeat_date`, `reminder_days`) para não migrar de novo na fase 5.

- [ ] Gerar migração; teste de unicidade do `guid`.

### Task 5: API de grupos — `src/worker/routes/groups.ts`

`GET /api/groups`, `POST /api/groups`, `GET /api/groups/:id`, `PATCH /api/groups/:id`, `POST /api/groups/:id/members`, `DELETE /api/groups/:id/members/:userId`, `DELETE /api/groups/:id`, `POST /api/groups/:id/restore`.

- [ ] Testes: só membro vê o grupo; adicionar membro cria amizades; sair ou remover só com saldo zero; excluir e restaurar.

### Task 6: API de despesas e acertos — `src/worker/routes/expenses.ts`, `src/worker/lib/ledger.ts`

`GET /api/expenses?groupId|friendId`, `POST /api/expenses`, `GET /api/expenses/:id`, `PUT /api/expenses/:id`, `DELETE /api/expenses/:id`, `POST /api/expenses/:id/restore`, `POST /api/payments`, `GET /api/balances`, `GET /api/friends/:id`.

- [ ] Testes: itens 3, 4 e 5 do Review Focus; saldo com amigo soma fora de grupo e grupos; quem não participa não vê; acerto zera o saldo.

### Task 7: Agenda — `src/shared/vcard.ts`, `src/app/contacts.ts`

- `parseVCard(text: string): { name: string; phones: string[] }[]` — desdobra linhas, lê `FN` e `TEL`, vários cartões.
- `pickContacts(): Promise<{ name; phones }[] | null>` — usa `navigator.contacts.select` quando existe; `null` quando não.

- [ ] Testes do vCard (um e vários cartões, linha dobrada, `TEL;TYPE=CELL`, `item1.TEL`). Implementar.

### Task 8: Telas

Amigos (resumo na comanda, saldo por linha, página do amigo), Grupos (lista, criar, página do grupo, configurações), despesa (nova, editar, detalhe, excluir e restaurar), acerto, adicionar pessoas pela agenda, arquivo ou digitando.

- [ ] Conferir no navegador: fluxo completo em 375 px e 1280 px, claro e escuro.
