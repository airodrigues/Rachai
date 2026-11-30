import { BookUser, FileUp } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { formatPhone, normalizePhone } from "../../shared/phone";
import type { Person } from "../../shared/schemas";
import type { ContactEntry } from "../../shared/vcard";
import { api, mensagemDe } from "../api";
import { registrar } from "../diag";
import { escolherDaAgenda, lerArquivosDeContato, limparNumero, podeEscolherDaAgenda } from "../contacts";
import { useAddPerson, useRefreshLedger } from "../queries";
import { t } from "../strings";
import { useToast } from "./bits";
import { Button } from "./Button";
import { Field, PhoneField } from "./Field";
import { pausarFolha, Sheet } from "./Sheet";

type Candidato = { nome: string; telefone: string; valido: boolean; marcado: boolean };

function paraCandidatos(contatos: ContactEntry[]): Candidato[] {
  const vistos = new Set<string>();
  const out: Candidato[] = [];
  for (const c of contatos) {
    // de cada contato, o primeiro número que normaliza; celular costuma vir primeiro
    const fones = c.phones.map(limparNumero).filter(Boolean);
    const bom = fones.find((p) => normalizePhone(p));
    const e164 = bom ? normalizePhone(bom)! : null;
    if (e164 && vistos.has(e164)) continue;
    if (e164) vistos.add(e164);
    out.push({ nome: c.name, telefone: e164 ?? fones[0] ?? "", valido: e164 !== null, marcado: e164 !== null });
  }
  return out;
}

/**
 * Adicionar pessoas: da agenda (onde o navegador permite), de um arquivo de
 * contato, ou digitando. Digitar é caminho de primeira classe: no iPhone é o principal.
 */
export function AddPeopleSheet({
  aberta,
  aoFechar,
  aoAdicionar,
}: {
  aberta: boolean;
  aoFechar: () => void;
  aoAdicionar?: (pessoas: Person[]) => void;
}) {
  const add = useAddPerson();
  const refresh = useRefreshLedger();
  const avisar = useToast();
  const arquivo = useRef<HTMLInputElement>(null);
  const campoNome = useRef<HTMLDivElement>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [erroFone, setErroFone] = useState<string | null>(null);
  const [candidatos, setCandidatos] = useState<Candidato[] | null>(null);
  const [enviando, setEnviando] = useState(false);
  // o que aconteceu com a escolha, dito dentro da própria folha (um aviso rápido passa despercebido)
  const [recado, setRecado] = useState<string | null>(null);
  const escolhendo = useRef(false);

  function fechar() {
    if (escolhendo.current) {
      registrar("agenda", { passo: "folha-quis-fechar" });
      return;
    }
    setRecado(null);
    setName("");
    setPhone("");
    setErroFone(null);
    setCandidatos(null);
    add.reset();
    aoFechar();
  }

  function digitado(e: FormEvent) {
    e.preventDefault();
    if (phone.trim() && !normalizePhone(phone)) {
      setErroFone(t.campos.celularInvalido);
      return;
    }
    setErroFone(null);
    add.mutate(
      { name, phone: phone.trim() || undefined },
      {
        onSuccess: (res) => {
          avisar(res.created ? t.amigos.adicionada(res.person.name) : t.amigos.jaExistia(res.person.name));
          aoAdicionar?.([res.person]);
          // a folha continua aberta para a próxima pessoa
          setName("");
          setPhone("");
          campoNome.current?.querySelector("input")?.focus();
        },
      },
    );
  }

  async function receber(contatos: ContactEntry[]) {
    const lista = paraCandidatos(contatos);
    registrar("agenda", { passo: "revisao", recebidos: contatos.length, candidatos: lista.length, validos: lista.filter((c) => c.valido).length });
    if (lista.length === 0) {
      setRecado(t.pessoas.nenhumContato);
      return;
    }
    setRecado(null);
    setCandidatos(lista);
  }

  async function daAgenda() {
    setRecado(null);
    // enquanto o seletor do sistema está na frente, a folha não pode se fechar sozinha
    escolhendo.current = true;
    // a folha modal sai da frente antes de o seletor abrir (no mesmo toque) e volta quando ele fecha
    const voltar = pausarFolha();
    try {
      const r = await escolherDaAgenda();
      voltar();
      if (r.erro) setRecado(t.pessoas.agendaFalhou(r.erro));
      else if (r.escolhidos === 0) setRecado(t.pessoas.nadaEscolhido);
      else if (r.contatos.length === 0) setRecado(t.pessoas.semTelefone);
      else await receber(r.contatos);
    } finally {
      voltar();
      escolhendo.current = false;
    }
  }

  async function adicionarMarcados() {
    if (!candidatos) return;
    setEnviando(true);
    const feitos: Person[] = [];
    try {
      for (const c of candidatos.filter((x) => x.marcado && x.valido)) {
        const res = await api<{ person: Person }>("/people", { body: { name: c.nome, phone: c.telefone } });
        feitos.push(res.person);
      }
      avisar(t.pessoas.adicionadasN(feitos.length));
      aoAdicionar?.(feitos);
      fechar();
    } catch (err) {
      avisar(mensagemDe(err), { erro: true });
    } finally {
      setEnviando(false);
      void refresh();
    }
  }

  const marcados = candidatos?.filter((c) => c.marcado && c.valido).length ?? 0;

  return (
    <Sheet aberta={aberta} aoFechar={fechar} titulo={candidatos ? t.pessoas.revisar : t.amigos.adicionarTitulo}>
      {candidatos ? (
        <div className="pilha pilha--folgada">
          <ul className="revisao">
            {candidatos.map((c, i) => (
              <li key={`${c.nome}-${i}`}>
                <input
                  type="checkbox"
                  className="divisao__marcar"
                  checked={c.marcado}
                  disabled={!c.valido}
                  aria-label={c.nome}
                  onChange={(e) =>
                    setCandidatos((atual) => atual!.map((x, j) => (j === i ? { ...x, marcado: e.target.checked } : x)))
                  }
                />
                <div className="caderneta__corpo">
                  <div className="caderneta__titulo">{c.nome}</div>
                  <div className="caderneta__detalhe">
                    {c.valido ? formatPhone(c.telefone) : `${c.telefone} (${t.pessoas.numeroInvalido})`}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <div className="pilha">
            <Button largo ocupado={enviando} disabled={marcados === 0} onClick={adicionarMarcados}>
              {t.pessoas.adicionarN(marcados)}
            </Button>
            <Button variante="quieto" largo onClick={() => setCandidatos(null)}>
              {t.app.cancelar}
            </Button>
          </div>
        </div>
      ) : (
        <div className="pilha pilha--folgada">
          <div className="pilha">
            {podeEscolherDaAgenda() && (
              <Button variante="contorno" largo icone={<BookUser />} onClick={() => void daAgenda()}>
                {t.pessoas.daAgenda}
              </Button>
            )}
            <Button variante="contorno" largo icone={<FileUp />} onClick={() => arquivo.current?.click()}>
              {t.pessoas.doArquivo}
            </Button>
            <input
              ref={arquivo}
              type="file"
              accept=".vcf,text/vcard,text/x-vcard"
              multiple
              hidden
              onChange={async (e) => {
                if (e.target.files?.length) await receber(await lerArquivosDeContato(e.target.files));
                e.target.value = "";
              }}
            />
            {recado && (
              <p className="aviso" role="alert">
                {recado}
              </p>
            )}
            <p className="pequeno texto-2">{t.pessoas.arquivoAjuda}</p>
          </div>

          <form className="pilha" onSubmit={digitado} noValidate>
            <h3>{t.pessoas.ouDigite}</h3>
            {add.isError && <p className="aviso" role="alert">{mensagemDe(add.error)}</p>}
            <div ref={campoNome}>
              <Field rotulo={t.campos.nome} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
            </div>
            <PhoneField
              rotulo={t.amigos.celularOpcional}
              ajuda={t.amigos.celularOpcionalAjuda}
              valor={phone}
              aoMudar={setPhone}
              erro={erroFone}
            />
            <Button type="submit" largo ocupado={add.isPending} disabled={!name.trim()}>
              {t.amigos.adicionarBotao}
            </Button>
          </form>
        </div>
      )}
    </Sheet>
  );
}
