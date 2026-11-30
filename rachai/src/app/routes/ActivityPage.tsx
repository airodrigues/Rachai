import { Activity as ActivityIcon } from "lucide-react";
import { Link } from "react-router";
import { formatMoney } from "../../shared/money";
import type { ActivityItem, Me } from "../../shared/schemas";
import { mensagemDe } from "../api";
import { instante, primeiroNome } from "../format";
import { useActivity, useMarkActivityRead } from "../queries";
import { t } from "../strings";
import { Avatar, EmptyState, Loading } from "../ui/bits";
import { Button } from "../ui/Button";

function frase(item: ActivityItem, me: string): string {
  const quem = item.actor.id === me ? t.feed.voce : primeiroNome(item.actor.name);
  const d = item.data.description ?? "";
  switch (item.kind) {
    case "expense_created":
      return t.feed.expense_created(quem, d);
    case "expense_updated":
      return t.feed.expense_updated(quem, d);
    case "expense_deleted":
      return t.feed.expense_deleted(quem, d);
    case "expense_restored":
      return t.feed.expense_restored(quem, d);
    case "payment_created":
      return t.feed.payment_created(quem);
    case "comment_added":
      return t.feed.comment_added(quem, d);
    case "group_created":
      return t.feed.group_created(quem, item.data.groupName ?? "");
    case "group_joined":
      return t.feed.group_joined(item.data.personName ?? quem, item.data.groupName ?? "");
    case "reminder":
      return t.feed.reminder(quem);
  }
}

function detalhe(item: ActivityItem): string {
  const partes: string[] = [];
  if (item.kind === "comment_added" && item.data.text) partes.push(`“${item.data.text}”`);
  else if (item.data.costMinor && item.data.currency) partes.push(formatMoney(item.data.costMinor, item.data.currency));
  if (item.data.groupName && item.kind !== "group_created" && item.kind !== "group_joined") partes.push(item.data.groupName);
  partes.push(instante(item.createdAt));
  return partes.join(", ");
}

const destino = (item: ActivityItem) =>
  item.expenseId ? `/despesas/${item.expenseId}` : item.groupId ? `/grupos/${item.groupId}` : "/atividade";

export function ActivityPage({ me }: { me: Me }) {
  const feed = useActivity();
  const marcar = useMarkActivityRead();

  return (
    <>
      <header className="pagina__topo">
        <h1>{t.atividade.titulo}</h1>
        {feed.data && feed.data.unread > 0 && (
          <Button variante="contorno" pequeno ocupado={marcar.isPending} onClick={() => marcar.mutate()}>
            {t.feed.marcarLidas}
          </Button>
        )}
      </header>

      {feed.isPending ? (
        <Loading />
      ) : feed.isError ? (
        <div className="pagina__bloco">
          <p className="aviso" role="alert">{mensagemDe(feed.error)}</p>
        </div>
      ) : feed.data.items.length === 0 ? (
        <EmptyState icone={<ActivityIcon />} titulo={t.atividade.vazioTitulo}>
          {t.atividade.vazioTexto}
        </EmptyState>
      ) : (
        <ul className="caderneta">
          {feed.data.items.map((item) => (
            <li key={item.id}>
              <Link to={destino(item)} className={item.read ? "caderneta__linha" : "caderneta__linha caderneta__linha--nova"}>
                <Avatar nome={item.actor.name} id={item.actor.id} />
                <span className="caderneta__corpo">
                  <span className="caderneta__titulo caderneta__titulo--livre">{frase(item, me.id)}</span>
                  <span className="caderneta__detalhe" style={{ display: "block" }}>
                    {detalhe(item)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
