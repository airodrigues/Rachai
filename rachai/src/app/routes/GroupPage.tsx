import { ArrowLeft, ChartColumn, Download, HandCoins, MessageCircle, Plus, Radio, ReceiptText, Settings2, UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { formatMoney } from "../../shared/money";
import { GROUP_TYPES, type GroupDetail, type Me } from "../../shared/schemas";
import { mensagemDe } from "../api";
import { primeiroNome, textoLiquido } from "../format";
import { useExpenses, useGroup, useGroupAction, usePeople } from "../queries";
import { t } from "../strings";
import { AddPeopleSheet } from "../ui/AddPeopleSheet";
import { Avatar, Comanda, EmptyState, Loading, useToast } from "../ui/bits";
import { Button, classeBotao, IconButton } from "../ui/Button";
import { Field } from "../ui/Field";
import { ExpenseRows, Saldos } from "../ui/ledger";
import { SettleSheet, type AcertoSugerido } from "../ui/SettleSheet";
import { Sheet } from "../ui/Sheet";
import { GroupInviteSection, NotesBlock, WhatsAppSection } from "./GroupExtras";
import { GroupIcon } from "./GroupsPage";

export function GroupPage({ me }: { me: Me }) {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const group = useGroup(id);
  const expenses = useExpenses({ groupId: id });
  const action = useGroupAction(id);
  const avisar = useToast();
  const [ajustando, setAjustando] = useState(false);
  const [pessoas, setPessoas] = useState(false);
  const [acerto, setAcerto] = useState<{ aberta: boolean; sugestao: AcertoSugerido | null }>({ aberta: false, sugestao: null });

  if (group.isPending) return <Loading />;
  if (group.isError) {
    return (
      <EmptyState titulo={mensagemDe(group.error)}>
        <Link to="/grupos">{t.amigo.voltar}</Link>
      </EmptyState>
    );
  }

  const g = group.data;
  const nomes = new Map(g.members.map((m) => [m.id, m.id === me.id ? t.despesa.voce : primeiroNome(m.name)]));
  const nome = (uid: string) => nomes.get(uid) ?? "?";
  const excluido = g.deletedAt !== null;

  // a primeira dívida que envolve quem está logado é a sugestão natural de acerto
  const minha = g.debts.find((d) => d.from === me.id) ?? g.debts.find((d) => d.to === me.id) ?? g.debts[0];
  const sugestaoPadrao: AcertoSugerido | null = minha
    ? { fromUserId: minha.from, toUserId: minha.to, amountMinor: minha.amount, currency: minha.currency, groupId: g.id }
    : null;

  return (
    <>
      <div className="topo-interno">
        <IconButton rotulo={t.amigo.voltar} onClick={() => navigate("/grupos")}>
          <ArrowLeft aria-hidden="true" />
        </IconButton>
        <span className="topo-interno__titulo" />
        {!excluido && (
          <IconButton rotulo={t.grupo.ajustes} onClick={() => setAjustando(true)}>
            <Settings2 aria-hidden="true" />
          </IconButton>
        )}
      </div>

      <div className="perfil">
        <GroupIcon tipo={g.groupType} />
        <div className="perfil__nome">
          <h1>{g.name}</h1>
          <p className="texto-2">
            {t.grupo.tipos[g.groupType]}, {t.grupo.membrosN(g.memberCount)}
          </p>
          {!excluido && (
            <p>
              <Saldos valores={g.myBalances} texto={textoLiquido} />
            </p>
          )}
        </div>
      </div>

      {!excluido && (
        <section className="pagina__bloco secao" aria-label={t.grupo.quemParticipa}>
          <span className="secao__titulo">{t.grupo.quemParticipa}</span>
          <div className="fichas">
            {g.members.map((m) =>
              m.id === me.id ? (
                <span key={m.id} className="ficha ficha--fixa">
                  <Avatar nome={m.name} id={m.id} tamanho="pequeno" />
                  {t.despesa.voce}
                </span>
              ) : (
                <Link key={m.id} to={`/amigos/${m.id}`} className="ficha ficha--fixa">
                  <Avatar nome={m.name} id={m.id} tamanho="pequeno" />
                  {m.name}
                </Link>
              ),
            )}
            <button type="button" className="ficha ficha--acao" onClick={() => setPessoas(true)}>
              <UserPlus aria-hidden="true" width={18} height={18} />
              {t.grupo.gerenciar}
            </button>
          </div>
          <p className="pequeno texto-2">{g.members.length <= 1 ? t.grupo.soVoceAjuda : t.grupo.participantesAjuda}</p>
        </section>
      )}

      {excluido ? (
        <div className="faixa">
          <span>{t.grupo.excluido}</span>
          <Button
            pequeno
            ocupado={action.isPending}
            onClick={() => action.mutate({ tipo: "restaurar" }, { onError: (err) => avisar(mensagemDe(err), { erro: true }) })}
          >
            {t.grupo.restaurar}
          </Button>
        </div>
      ) : (
        <>
          <div className="pagina__bloco linha-acoes">
            <Link className={classeBotao()} to={`/despesas/nova?grupo=${g.id}`}>
              <span className="botao__icone" aria-hidden="true">
                <Plus />
              </span>
              {t.amigo.novaDespesa}
            </Link>
            <Button variante="contorno" icone={<HandCoins />} onClick={() => setAcerto({ aberta: true, sugestao: sugestaoPadrao })}>
              {t.amigo.acertar}
            </Button>
            <Link className={classeBotao({ variante: "contorno" })} to={`/ao-vivo/nova?grupo=${g.id}`}>
              <span className="botao__icone" aria-hidden="true">
                <Radio />
              </span>
              {t.aoVivo.botao}
            </Link>
            {g.whatsappUrl && (
              <a className={classeBotao({ variante: "whatsapp" })} href={g.whatsappUrl} target="_blank" rel="noopener noreferrer">
                <span className="botao__icone" aria-hidden="true">
                  <MessageCircle />
                </span>
                {t.whatsapp.titulo}
              </a>
            )}
          </div>

          {g.debts.length > 0 && (
            <div className="pagina__bloco">
              <Comanda>
                <p className="comanda__titulo">{t.grupo.quemDeve}</p>
                {g.debts.map((d) => (
                  <div key={`${d.from}-${d.to}-${d.currency}`} className="comanda__linha">
                    <span>{t.saldo.deveA(nome(d.from), nome(d.to).toLowerCase() === "você" ? "você" : nome(d.to))}</span>
                    <strong>{formatMoney(d.amount, d.currency)}</strong>
                  </div>
                ))}
              </Comanda>
            </div>
          )}

          <div className="pagina__bloco linha-acoes">
            <Link className={classeBotao({ variante: "quieto", pequeno: true })} to={`/grupos/${g.id}/totais`}>
              <span className="botao__icone" aria-hidden="true">
                <ChartColumn />
              </span>
              {t.totais.botao}
            </Link>
            <a className={classeBotao({ variante: "quieto", pequeno: true })} href={`/api/groups/${g.id}/export.csv`} download>
              <span className="botao__icone" aria-hidden="true">
                <Download />
              </span>
              {t.exportar.botao}
            </a>
          </div>

          <NotesBlock group={g} />
        </>
      )}

      {expenses.isPending ? (
        <Loading />
      ) : expenses.isError ? (
        <div className="pagina__bloco">
          <p className="aviso" role="alert">{mensagemDe(expenses.error)}</p>
        </div>
      ) : expenses.data.expenses.length === 0 ? (
        <EmptyState icone={<ReceiptText />} titulo={t.grupo.semDespesas}>
          {t.grupo.semDespesasTexto}
        </EmptyState>
      ) : (
        <>
          <ExpenseRows expenses={expenses.data.expenses} people={expenses.data.people} me={me.id} />
          {expenses.data.truncated && <p className="pagina__bloco pequeno texto-2">{t.despesa.cortada}</p>}
        </>
      )}

      <SettleSheet
        aberta={acerto.aberta}
        aoFechar={() => setAcerto({ aberta: false, sugestao: null })}
        pessoas={g.members}
        sugestao={acerto.sugestao ?? { fromUserId: me.id, toUserId: g.members.find((m) => m.id !== me.id)?.id ?? me.id, amountMinor: 0, currency: me.defaultCurrency, groupId: g.id }}
        moedaPadrao={me.defaultCurrency}
      />
      <GroupSettingsSheet aberta={ajustando} aoFechar={() => setAjustando(false)} group={g} />
      <MembersSheet aberta={pessoas} aoFechar={() => setPessoas(false)} group={g} me={me} />
    </>
  );
}

/** Quem participa do grupo: tirar gente, pôr amigos e cadastrar pessoa nova já dentro do grupo. */
function MembersSheet({ aberta, aoFechar, group, me }: { aberta: boolean; aoFechar: () => void; group: GroupDetail; me: Me }) {
  const action = useGroupAction(group.id);
  const people = usePeople();
  const avisar = useToast();
  const navigate = useNavigate();
  const [nova, setNova] = useState(false);
  const erro = (err: unknown) => avisar(mensagemDe(err), { erro: true });

  const dentro = new Set(group.members.map((m) => m.id));
  const fora = (people.data ?? []).filter((p) => !dentro.has(p.id));

  async function incluir(ids: string[]) {
    // um de cada vez: cada entrada mexe no mesmo grupo
    for (const personId of ids) {
      if (dentro.has(personId)) continue;
      try {
        await action.mutateAsync({ tipo: "adicionar", personId });
      } catch (err) {
        erro(err);
      }
    }
  }

  return (
    <>
      <Sheet aberta={aberta} aoFechar={aoFechar} titulo={t.grupo.quemParticipa}>
        <div className="pilha pilha--folgada">
          <ul className="divisao">
            {group.members.map((m) => (
              <li key={m.id} className="divisao__linha">
                <Avatar nome={m.name} id={m.id} tamanho="pequeno" />
                <span className="divisao__nome">{m.id === me.id ? `${m.name} (${t.despesa.voce.toLowerCase()})` : m.name}</span>
                <Button
                  variante="quieto"
                  pequeno
                  onClick={() =>
                    action.mutate(
                      { tipo: "remover", userId: m.id },
                      {
                        onSuccess: () => {
                          if (m.id === me.id) navigate("/grupos");
                        },
                        onError: erro,
                      },
                    )
                  }
                >
                  {m.id === me.id ? t.grupo.sair : t.grupo.remover}
                </Button>
              </li>
            ))}
          </ul>

          <div className="secao">
            <span className="secao__titulo">{t.grupo.adicionarMembro}</span>
            <div className="fichas">
              {fora.map((p) => (
                <button key={p.id} type="button" className="ficha" disabled={action.isPending} onClick={() => void incluir([p.id])}>
                  <Avatar nome={p.name} id={p.id} tamanho="pequeno" />
                  {p.name}
                </button>
              ))}
              <button type="button" className="ficha ficha--acao" onClick={() => setNova(true)}>
                <UserPlus aria-hidden="true" width={18} height={18} />
                {t.grupo.pessoaNova}
              </button>
            </div>
            <p className="pequeno texto-2">{t.grupo.semContaAjuda}</p>
          </div>
        </div>
      </Sheet>
      {/* pessoa cadastrada por aqui já entra no grupo */}
      <AddPeopleSheet aberta={nova} aoFechar={() => setNova(false)} aoAdicionar={(novas) => void incluir(novas.map((p) => p.id))} />
    </>
  );
}

function GroupSettingsSheet({ aberta, aoFechar, group }: { aberta: boolean; aoFechar: () => void; group: GroupDetail }) {
  const action = useGroupAction(group.id);
  const avisar = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState(group.name);
  const [tipo, setTipo] = useState<string>(group.groupType);
  const erro = (err: unknown) => avisar(mensagemDe(err), { erro: true });

  const mudou = name.trim() !== group.name || tipo !== group.groupType;

  function salvar(e: FormEvent) {
    e.preventDefault();
    action.mutate(
      { tipo: "editar", body: { name, groupType: tipo, version: group.version } },
      { onSuccess: () => avisar(t.app.salvo), onError: erro },
    );
  }

  return (
    <Sheet aberta={aberta} aoFechar={aoFechar} titulo={t.grupo.ajustes}>
      <div className="pilha pilha--folgada">
        <form className="pilha" onSubmit={salvar}>
          <Field rotulo={t.grupo.nome} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          <div className="fichas">
            {GROUP_TYPES.map((gt) => (
              <button key={gt} type="button" className="ficha ficha--simples" aria-pressed={tipo === gt} onClick={() => setTipo(gt)}>
                {t.grupo.tipos[gt]}
              </button>
            ))}
          </div>
          <div className="linha-acoes">
            <Button type="submit" pequeno ocupado={action.isPending} disabled={!mudou || !name.trim()}>
              {t.app.salvar}
            </Button>
          </div>
        </form>

        <label className="interruptor">
          <input
            type="checkbox"
            checked={group.simplifyByDefault}
            onChange={(e) =>
              action.mutate(
                { tipo: "editar", body: { simplifyByDefault: e.target.checked, version: group.version } },
                { onError: erro },
              )
            }
          />
          <span>
            <strong>{t.grupo.simplificar}</strong>
            <span className="pequeno texto-2" style={{ display: "block" }}>
              {t.grupo.simplificarAjuda}
            </span>
          </span>
        </label>

        <WhatsAppSection group={group} />
        <GroupInviteSection group={group} />

        <div className="secao">
          <p className="pequeno texto-2">{t.grupo.excluirAviso}</p>
          <div className="linha-acoes">
            <Button
              variante="perigo"
              onClick={() =>
                action.mutate(
                  { tipo: "excluir" },
                  {
                    onSuccess: () => {
                      aoFechar();
                      navigate("/grupos");
                    },
                    onError: erro,
                  },
                )
              }
            >
              {t.grupo.excluir}
            </Button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
