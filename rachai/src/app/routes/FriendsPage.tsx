import { Copy, MessageCircle, UserPlus, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { formatPhone, normalizePhone } from "../../shared/phone";
import type { InviteLink, Person } from "../../shared/schemas";
import { mensagemDe } from "../api";
import { useAddPerson, useInvitePerson, usePeople } from "../queries";
import { t } from "../strings";
import { Avatar, Comanda, EmptyState, Loading, useToast } from "../ui/bits";
import { Button, classeBotao } from "../ui/Button";
import { Field, PhoneField } from "../ui/Field";
import { Sheet } from "../ui/Sheet";

export function FriendsPage() {
  const people = usePeople();
  const [adicionando, setAdicionando] = useState(false);
  const [convite, setConvite] = useState<{ pessoa: Person; link: InviteLink } | null>(null);
  const invite = useInvitePerson();
  const avisar = useToast();

  function convidar(pessoa: Person) {
    invite.mutate(pessoa.id, {
      onSuccess: (link) => setConvite({ pessoa, link }),
      onError: (err) => avisar(mensagemDe(err), { erro: true }),
    });
  }

  return (
    <>
      <header className="pagina__topo">
        <h1>{t.amigos.titulo}</h1>
        {people.data && people.data.length > 0 && (
          <Button pequeno icone={<UserPlus />} onClick={() => setAdicionando(true)}>
            {t.amigos.adicionar}
          </Button>
        )}
      </header>

      <div className="pagina__bloco">
        <Comanda>
          <p className="comanda__titulo">{t.amigos.resumoVazio}</p>
          <p className="comanda__nota">{t.amigos.resumoVazioNota}</p>
        </Comanda>
      </div>

      {people.isPending ? (
        <Loading />
      ) : people.isError ? (
        <div className="pagina__bloco">
          <p className="aviso" role="alert">{mensagemDe(people.error)}</p>
        </div>
      ) : people.data.length === 0 ? (
        <EmptyState
          icone={<Users />}
          titulo={t.amigos.vazioTitulo}
          acao={
            <Button icone={<UserPlus />} onClick={() => setAdicionando(true)}>
              {t.amigos.adicionar}
            </Button>
          }
        >
          {t.amigos.vazioTexto}
        </EmptyState>
      ) : (
        <ul className="caderneta">
          {people.data.map((p) => (
            <li key={p.id} className="caderneta__linha">
              <Avatar nome={p.name} id={p.id} />
              <div className="caderneta__corpo">
                <div className="caderneta__titulo">{p.name}</div>
                <div className="caderneta__detalhe">{p.phone ? formatPhone(p.phone) : t.amigos.semNumero}</div>
              </div>
              <div className="caderneta__fim">
                <AcaoPessoa pessoa={p} aoConvidar={() => convidar(p)} ocupado={invite.isPending && invite.variables === p.id} />
              </div>
            </li>
          ))}
        </ul>
      )}

      <AddPersonSheet aberta={adicionando} aoFechar={() => setAdicionando(false)} />
      <InviteSheet convite={convite} aoFechar={() => setConvite(null)} />
    </>
  );
}

function AcaoPessoa({ pessoa, aoConvidar, ocupado }: { pessoa: Person; aoConvidar: () => void; ocupado: boolean }) {
  if (!pessoa.phone) return <span className="selo">{t.amigos.semConta}</span>;
  if (pessoa.registrationStatus === "confirmed") return null;
  return (
    <Button variante="whatsapp" pequeno icone={<MessageCircle />} onClick={aoConvidar} ocupado={ocupado}>
      {pessoa.registrationStatus === "invited" ? t.amigos.reenviar : t.amigos.convidar}
    </Button>
  );
}

function AddPersonSheet({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  const add = useAddPerson();
  const avisar = useToast();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [erroFone, setErroFone] = useState<string | null>(null);

  function fechar() {
    setName("");
    setPhone("");
    setErroFone(null);
    add.reset();
    aoFechar();
  }

  function enviar(e: FormEvent) {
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
          fechar();
        },
      },
    );
  }

  return (
    <Sheet aberta={aberta} aoFechar={fechar} titulo={t.amigos.adicionarTitulo}>
      <form className="pilha pilha--folgada" onSubmit={enviar} noValidate>
        {add.isError && <p className="aviso" role="alert">{mensagemDe(add.error)}</p>}
        <div className="pilha">
          <Field rotulo={t.campos.nome} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus />
          <PhoneField
            rotulo={t.amigos.celularOpcional}
            ajuda={t.amigos.celularOpcionalAjuda}
            valor={phone}
            aoMudar={setPhone}
            erro={erroFone}
          />
        </div>
        <Button type="submit" largo ocupado={add.isPending} disabled={!name.trim()}>
          {t.amigos.adicionarBotao}
        </Button>
      </form>
    </Sheet>
  );
}

function InviteSheet({
  convite,
  aoFechar,
}: {
  convite: { pessoa: Person; link: InviteLink } | null;
  aoFechar: () => void;
}) {
  const avisar = useToast();

  async function copiar(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      avisar(t.amigos.linkCopiado);
    } catch {
      avisar(url);
    }
  }

  return (
    <Sheet aberta={convite !== null} aoFechar={aoFechar} titulo={convite ? t.amigos.conviteTitulo(convite.pessoa.name) : ""}>
      {convite && (
        <div className="pilha pilha--folgada">
          <p className="texto-2">{convite.link.kind === "reset" ? t.amigos.resetTexto : t.amigos.conviteTexto}</p>
          <div className="pilha">
            <a
              className={classeBotao({ variante: "whatsapp", largo: true })}
              href={convite.link.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="botao__icone" aria-hidden="true">
                <MessageCircle />
              </span>
              {t.amigos.abrirWhatsapp}
            </a>
            <Button variante="quieto" largo icone={<Copy />} onClick={() => copiar(convite.link.url)}>
              {t.amigos.copiarLink}
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
