import { parseVCard, type ContactEntry } from "../shared/vcard";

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
 * Abre o seletor de contatos do sistema. Só chegam ao app os contatos que a
 * pessoa marcar; a agenda inteira nunca é lida. Devolve `[]` se ela cancelar.
 */
export async function escolherDaAgenda(): Promise<ContactEntry[]> {
  const m = manager();
  if (!m) return [];
  try {
    const picked = await m.select(["name", "tel"], { multiple: true });
    return picked
      .map((c) => ({ name: (c.name?.[0] ?? "").trim(), phones: (c.tel ?? []).map((p) => p.trim()).filter(Boolean) }))
      .filter((c) => c.name && c.phones.length > 0);
  } catch {
    return [];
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
