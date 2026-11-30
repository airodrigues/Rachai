import { parseVCard, type ContactEntry } from "../shared/vcard";
import { formatoDe, registrar } from "./diag";

type ContactsManager = {
  select: (props: string[], opts?: { multiple?: boolean }) => Promise<{ name?: string[]; tel?: string[] }[]>;
};

const manager = (): ContactsManager | null => {
  const nav = navigator as Navigator & { contacts?: ContactsManager };
  return nav.contacts && typeof nav.contacts.select === "function" ? nav.contacts : null;
};

/** O navegador deixa escolher contatos da agenda? Hoje, só o Chrome no Android. */
export const podeEscolherDaAgenda = (): boolean => manager() !== null;

/**
 * A agenda do celular guarda números com caracteres invisíveis (marcas de direção
 * de texto, espaço que não quebra, hífen especial). Sobram só os dígitos e o "+".
 */
export const limparNumero = (bruto: string): string => {
  const so = bruto.replace(/[^\d+]/g, "");
  return so.startsWith("+") ? `+${so.slice(1).replace(/\+/g, "")}` : so.replace(/\+/g, "");
};

export type Escolha = { contatos: ContactEntry[]; escolhidos: number; erro: string | null };

/**
 * Abre o seletor de contatos do sistema. Só chegam ao app os contatos que a
 * pessoa marcar; a agenda inteira nunca é lida. `escolhidos` diz quantos ela
 * marcou, para dar para avisar quando nenhum deles tinha telefone.
 */
export async function escolherDaAgenda(): Promise<Escolha> {
  const m = manager();
  if (!m) {
    registrar("agenda", { passo: "sem-suporte" });
    return { contatos: [], escolhidos: 0, erro: null };
  }
  const inicio = Date.now();
  try {
    // nada entre o toque e este pedido: o seletor exige nascer direto do gesto da pessoa
    const pedido = m.select(["name", "tel"], { multiple: true });
    registrar("agenda", { passo: "abrindo", semFolha: !document.querySelector("dialog[open]") });
    const picked = await pedido;
    registrar("agenda", {
      passo: "voltou",
      ms: Date.now() - inicio,
      foco: document.hasFocus(),
      tipo: Array.isArray(picked) ? "lista" : typeof picked,
      quantos: Array.isArray(picked) ? picked.length : null,
      // só o formato: quantos nomes, e os telefones com os dígitos trocados por 9
      contatos: (Array.isArray(picked) ? picked : []).slice(0, 8).map((c) => ({
        chaves: Object.keys(c ?? {}),
        nomes: (c?.name ?? []).map((n) => n.length),
        fones: (c?.tel ?? []).map(formatoDe),
      })),
    });
    const contatos = picked
      .map((c) => {
        const phones = (c.tel ?? []).map(limparNumero).filter(Boolean);
        // contato sem nome na agenda entra com o próprio número no lugar do nome
        return { name: (c.name?.find((n) => n.trim()) ?? phones[0] ?? "").trim(), phones };
      })
      .filter((c) => c.phones.length > 0);
    return { contatos, escolhidos: picked.length, erro: null };
  } catch (err) {
    registrar("agenda", { passo: "erro", nome: (err as Error)?.name, msg: String((err as Error)?.message ?? err).slice(0, 300) });
    return { contatos: [], escolhidos: 0, erro: err instanceof Error ? err.message : String(err) };
  }
}

/** Lê um ou mais arquivos .vcf escolhidos pela pessoa. */
export async function lerArquivosDeContato(files: FileList | File[]): Promise<ContactEntry[]> {
  const out: ContactEntry[] = [];
  for (const file of Array.from(files)) {
    out.push(...parseVCard(await file.text()));
  }
  return out;
}
