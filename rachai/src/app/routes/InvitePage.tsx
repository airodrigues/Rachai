import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { PASSWORD_MIN } from "../../shared/schemas";
import { mensagemDe } from "../api";
import { useAcceptInvite, useInviteInfo } from "../queries";
import { t } from "../strings";
import { Loading } from "../ui/bits";
import { Button, classeBotao } from "../ui/Button";
import { Field } from "../ui/Field";
import { EntryLayout } from "./EntryLayout";

/** Quem recebeu o link pelo WhatsApp cria (ou troca) a senha aqui. */
export function InvitePage() {
  const { token = "" } = useParams();
  const info = useInviteInfo(token);
  const accept = useAcceptInvite(token);
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  if (info.isPending) return <Loading />;

  if (info.isError) {
    return (
      <EntryLayout>
        <div className="pilha pilha--folgada">
          <div className="pilha">
            <h1>{t.convite.invalidoTitulo}</h1>
            <p className="texto-2">{mensagemDe(info.error)}</p>
          </div>
          <Link className={classeBotao({ variante: "contorno", largo: true })} to="/entrar">
            {t.convite.irParaEntrar}
          </Link>
        </div>
      </EntryLayout>
    );
  }

  const reset = info.data.kind === "reset";

  // Entrar é sempre um toque da pessoa, nunca automático ao abrir a página: o WhatsApp
  // abre o link sozinho para montar a prévia, e isso gastaria o convite, que só vale uma vez.
  function enviar(e: FormEvent) {
    e.preventDefault();
    if (password && password.length < PASSWORD_MIN) {
      setErro(t.campos.senhaCurta);
      return;
    }
    setErro(null);
    accept.mutate(password ? { password } : {}, { onSuccess: () => navigate("/amigos", { replace: true }) });
  }

  return (
    <EntryLayout>
      <form className="pilha pilha--folgada" onSubmit={enviar} noValidate>
        <div className="pilha">
          <h1>{reset ? t.convite.redefinirTitulo : t.convite.ola(info.data.name.split(" ")[0] ?? info.data.name)}</h1>
          <p className="texto-2">{reset ? t.convite.redefinirTexto : `${t.convite.chamou(info.data.inviterName)} ${t.convite.jaCadastrado}`}</p>
        </div>
        {accept.isError && <p className="aviso" role="alert">{mensagemDe(accept.error)}</p>}
        <div className="pilha">
          <Field rotulo={t.convite.seuNumero} value={info.data.phoneMasked} readOnly tabIndex={-1} />
        </div>
        <Button type="submit" largo ocupado={accept.isPending}>
          {reset ? t.convite.redefinirBotao : t.convite.botao}
        </Button>
        <Field
          rotulo={t.convite.senhaOpcional}
          ajuda={t.convite.senhaOpcionalAjuda}
          erro={erro}
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </form>
    </EntryLayout>
  );
}
