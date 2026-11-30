import type { ExpenseInput } from "./schemas";

/**
 * Fila de despesas lançadas sem conexão. Cada despesa já leva o `guid` criado no
 * formulário, então reenviar é seguro: a API reconhece e não duplica.
 * O armazenamento e o envio são injetados, para a regra poder ser testada sem navegador.
 */

export type Pending = { guid: string; body: ExpenseInput; queuedAt: number };

export type OutboxStore = {
  read(): Promise<Pending[]>;
  write(items: Pending[]): Promise<void>;
};

/** O que o envio pode responder: foi, sem rede (tenta depois) ou recusado (não adianta repetir). */
export type SendResult = "sent" | "offline" | "rejected";

export async function enqueue(store: OutboxStore, body: ExpenseInput, now = Date.now()): Promise<number> {
  const items = await store.read();
  if (!items.some((p) => p.guid === body.guid)) items.push({ guid: body.guid, body, queuedAt: now });
  await store.write(items);
  return items.length;
}

/**
 * Tenta enviar tudo, na ordem em que foi lançado. Para na primeira falha de rede,
 * mantendo o resto na fila; o que a API recusou sai da fila e é devolvido para avisar a pessoa.
 */
export async function flush(
  store: OutboxStore,
  send: (body: ExpenseInput) => Promise<SendResult>,
): Promise<{ sent: number; rejected: Pending[]; left: number }> {
  const items = await store.read();
  const rejected: Pending[] = [];
  let sent = 0;
  let i = 0;
  for (; i < items.length; i++) {
    const result = await send(items[i]!.body);
    if (result === "offline") break;
    if (result === "sent") sent++;
    else rejected.push(items[i]!);
  }
  const left = items.slice(i);
  if (i > 0) await store.write(left);
  return { sent, rejected, left: left.length };
}
