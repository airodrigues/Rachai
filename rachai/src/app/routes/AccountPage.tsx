import { KeyRound, LogOut } from "lucide-react";
import { useState, type FormEvent } from "react";
import { formatPhone } from "../../shared/phone";
import { PASSWORD_MIN, type Me } from "../../shared/schemas";
import { mensagemDe } from "../api";
import { InstallButton, useModoInstalar } from "../instalar";
import { PushSection } from "../push";
import { useChangePassword, useLogout, useUpdateMe } from "../queries";
import { MOEDAS, t } from "../strings";
import { useTema, type Tema } from "../tema";
import { Avatar, useToast } from "../ui/bits";
import { Button } from "../ui/Button";
import { Field, SelectField } from "../ui/Field";
import { Sheet } from "../ui/Sheet";

export function AccountPage({ me }: { me: Me }) {
  const update = useUpdateMe();
  const logout = useLogout();
  const avisar = useToast();
  const [name, setName] = useState(me.name);
  const [currency, setCurrency] = useState(me.defaultCurrency);
  const [trocando, setTrocando] = useState(false);
  const [tema, escolherTema] = useTema();
  const modoInstalar = useModoInstalar();
  const mudou = name.trim() !== me.name || currency !== me.defaultCurrency;

  function salvar(e: FormEvent) {
    e.preventDefault();
    update.mutate(
      { name, defaultCurrency: currency },
      {
        onSuccess: () => avisar(t.app.salvo),
        onError: (err) => avisar(mensagemDe(err), { erro: true }),
      },
    );
  }

  return (
    <>
      <header className="pagina__topo">
        <h1>{t.conta.titulo}</h1>
      </header>

      <div className="pagina__bloco" style={{ display: "flex", alignItems: "center", gap: "var(--e4)" }}>
        <Avatar nome={me.name} id={me.id} tamanho="grande" />
        <div>
          <h2>{me.name}</h2>
          <p className="texto-2">{me.phone ? formatPhone(me.phone) : ""}</p>
        </div>
      </div>

      <form className="pagina__bloco pilha pilha--folgada" onSubmit={salvar}>
        <h3>{t.conta.perfil}</h3>
        <div className="pilha">
          <Field rotulo={t.campos.nome} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          <SelectField rotulo={t.conta.moeda} value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {MOEDAS.map((m) => (
              <option key={m.code} value={m.code}>
                {m.nome}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="linha-acoes">
          <Button type="submit" ocupado={update.isPending} disabled={!mudou || !name.trim()}>
            {t.app.salvar}
          </Button>
        </div>
      </form>

      <div className="pagina__bloco secao">
        <h3>{t.conta.aparencia}</h3>
        <div className="segmentado" role="group" aria-label={t.conta.aparencia}>
          {(["auto", "claro", "escuro"] as Tema[]).map((opcao) => (
            <button key={opcao} type="button" className="segmentado__opcao" aria-pressed={tema === opcao} onClick={() => escolherTema(opcao)}>
              {t.conta.temas[opcao]}
            </button>
          ))}
        </div>
        <p className="pequeno texto-2">{t.conta.aparenciaAjuda}</p>
      </div>

      <PushSection />

      {modoInstalar !== "instalado" && (
        <div className="pagina__bloco secao">
          <h3>{t.conta.instalarTitulo}</h3>
          <p className="pequeno texto-2">{t.conta.instalarAjuda}</p>
          <div className="linha-acoes">
            <InstallButton variante="contorno" />
          </div>
        </div>
      )}

      <div className="pagina__bloco linha-acoes">
        <Button variante="contorno" icone={<KeyRound />} onClick={() => setTrocando(true)}>
          {t.conta.trocarSenha}
        </Button>
        <Button variante="perigo" icone={<LogOut />} onClick={() => logout.mutate()} ocupado={logout.isPending}>
          {t.conta.sair}
        </Button>
      </div>

      <PasswordSheet aberta={trocando} aoFechar={() => setTrocando(false)} />
    </>
  );
}

function PasswordSheet({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  const change = useChangePassword();
  const avisar = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  function fechar() {
    setCurrent("");
    setNext("");
    setErro(null);
    change.reset();
    aoFechar();
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (next.length < PASSWORD_MIN) {
      setErro(t.campos.senhaCurta);
      return;
    }
    setErro(null);
    change.mutate(
      { current, next },
      {
        onSuccess: () => {
          avisar(t.conta.senhaTrocada);
          fechar();
        },
      },
    );
  }

  return (
    <Sheet aberta={aberta} aoFechar={fechar} titulo={t.conta.trocarSenha}>
      <form className="pilha pilha--folgada" onSubmit={enviar} noValidate>
        {change.isError && <p className="aviso" role="alert">{mensagemDe(change.error)}</p>}
        <div className="pilha">
          <Field
            rotulo={t.campos.senhaAtual}
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            autoFocus
          />
          <Field
            rotulo={t.campos.senhaNova}
            ajuda={t.campos.senhaAjuda}
            erro={erro}
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
        </div>
        <Button type="submit" largo ocupado={change.isPending} disabled={!current || !next}>
          {t.conta.trocarSenha}
        </Button>
      </form>
    </Sheet>
  );
}
