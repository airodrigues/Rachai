import { ArrowLeft, ChartColumn } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { categoryOf } from "../../shared/categories";
import { formatMoney } from "../../shared/money";
import { mensagemDe } from "../api";
import { useGroup, useGroupTotals } from "../queries";
import { t } from "../strings";
import { EmptyState, Loading } from "../ui/bits";
import { IconButton } from "../ui/Button";

const nomeDoMes = new Intl.DateTimeFormat("pt-BR", { month: "short", year: "2-digit", timeZone: "UTC" });
const mes = (ym: string) => nomeDoMes.format(new Date(`${ym}-01T00:00:00Z`)).replace(".", "");

/** Barras horizontais: cada linha mostra o nome, a barra proporcional ao maior valor e o valor. */
function Barras({ titulo, linhas, moeda }: { titulo: string; linhas: { rotulo: string; valor: number; nota?: string }[]; moeda: string }) {
  const maior = Math.max(1, ...linhas.map((l) => l.valor));
  return (
    <section className="pagina__bloco secao">
      <h3>{titulo}</h3>
      <ul className="barras">
        {linhas.map((l) => (
          <li key={l.rotulo} className="barras__linha">
            <span className="barras__rotulo">{l.rotulo}</span>
            <span className="barras__valor">{formatMoney(l.valor, moeda)}</span>
            <span className="barras__trilho" aria-hidden="true">
              <span className="barras__barra" style={{ width: `${Math.max(2, (l.valor / maior) * 100)}%` }} />
            </span>
            {l.nota && <span className="barras__nota">{l.nota}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function TotalsPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const group = useGroup(id);
  const totals = useGroupTotals(id);

  if (group.isPending || totals.isPending) return <Loading />;
  const erro = group.error ?? totals.error;
  if (erro) {
    return (
      <EmptyState titulo={mensagemDe(erro)}>
        <Link to="/grupos">{t.amigo.voltar}</Link>
      </EmptyState>
    );
  }

  return (
    <>
      <div className="topo-interno">
        <IconButton rotulo={t.amigo.voltar} onClick={() => navigate(`/grupos/${id}`)}>
          <ArrowLeft aria-hidden="true" />
        </IconButton>
        <h1 className="topo-interno__titulo" style={{ fontSize: "1.375rem" }}>
          {t.totais.titulo(group.data!.name)}
        </h1>
      </div>

      {totals.data!.currencies.length === 0 ? (
        <EmptyState icone={<ChartColumn />} titulo={t.totais.vazio}>
          {t.totais.vazioTexto}
        </EmptyState>
      ) : (
        totals.data!.currencies.map((c) => (
          <div key={c.currency}>
            <div className="despesa-topo">
              <p className="texto-2">{t.totais.gasto}</p>
              <p className="despesa-topo__valor">{formatMoney(c.totalMinor, c.currency)}</p>
            </div>
            <Barras titulo={t.totais.porCategoria} moeda={c.currency} linhas={c.byCategory.map((x) => ({ rotulo: categoryOf(x.categoryId).name, valor: x.amountMinor }))} />
            <Barras titulo={t.totais.porMes} moeda={c.currency} linhas={c.byMonth.map((x) => ({ rotulo: mes(x.month), valor: x.amountMinor }))} />
            <Barras
              titulo={t.totais.porPessoa}
              moeda={c.currency}
              linhas={c.byPerson.map((x) => ({ rotulo: x.name, valor: x.owedMinor, nota: t.totais.pagou(formatMoney(x.paidMinor, c.currency)) }))}
            />
          </div>
        ))
      )}
    </>
  );
}
