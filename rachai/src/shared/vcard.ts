/**
 * Leitor mínimo de arquivo de contato (.vcf). É o caminho de quem está no iPhone,
 * onde o navegador não deixa escolher contatos da agenda: a pessoa compartilha o
 * contato como arquivo e importa aqui.
 */

export type ContactEntry = { name: string; phones: string[] };

function decodeQuotedPrintable(value: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < value.length; i++) {
    if (value[i] === "=" && /^[0-9A-Fa-f]{2}$/.test(value.slice(i + 1, i + 3))) {
      bytes.push(parseInt(value.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(...new TextEncoder().encode(value[i]!));
    }
  }
  return new TextDecoder("utf-8").decode(new Uint8Array(bytes));
}

const unescape = (v: string) => v.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();

export function parseVCard(text: string): ContactEntry[] {
  // linha que começa com espaço ou tab continua a anterior
  const lines = text.replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").split("\n");
  const out: ContactEntry[] = [];
  let current: { fn: string; n: string; phones: string[] } | null = null;

  for (const line of lines) {
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    const head = line.slice(0, colon);
    let value = line.slice(colon + 1);
    const params = head.split(";");
    // "item1.TEL" → "TEL"
    const prop = params[0]!.split(".").pop()!.toUpperCase();

    if (prop === "BEGIN" && value.trim().toUpperCase() === "VCARD") {
      current = { fn: "", n: "", phones: [] };
      continue;
    }
    if (!current) continue;

    if (prop === "END") {
      const name = current.fn || current.n;
      if (name && current.phones.length > 0) out.push({ name, phones: current.phones });
      current = null;
      continue;
    }

    if (params.some((p) => /^ENCODING=QUOTED-PRINTABLE$/i.test(p))) value = decodeQuotedPrintable(value);

    if (prop === "FN") {
      current.fn = unescape(value);
    } else if (prop === "N") {
      const [family = "", given = ""] = value.split(/(?<!\\);/).map(unescape);
      current.n = `${given} ${family}`.trim();
    } else if (prop === "TEL") {
      const phone = value.trim().replace(/^tel:/i, "");
      const key = phone.replace(/\D/g, "");
      if (key && !current.phones.some((p) => p.replace(/\D/g, "") === key)) current.phones.push(phone);
    }
  }
  return out;
}
