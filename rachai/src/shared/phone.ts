/**
 * Celular é a identidade da pessoa no Rachaí: dois formatos do mesmo número
 * precisam cair sempre no mesmo E.164, senão a pessoa duplica e o saldo se divide.
 */

const BR = "55";

/** DDDs válidos: dois dígitos, nenhum deles zero, de 11 a 99. */
function isValidDdd(ddd: string): boolean {
  return /^[1-9][1-9]$/.test(ddd);
}

function normalizeBrazilNational(national: string): string | null {
  // national = DDD + número local (10 ou 11 dígitos)
  if (national.length !== 10 && national.length !== 11) return null;
  const ddd = national.slice(0, 2);
  let local = national.slice(2);
  if (!isValidDdd(ddd)) return null;
  if (local.length === 8) {
    // 8 dígitos começando em 6–9 é celular no formato antigo: ganha o nono dígito
    if (/^[6-9]/.test(local)) local = `9${local}`;
    else if (!/^[2-5]/.test(local)) return null;
  } else if (!local.startsWith("9")) {
    // 9 dígitos só existe para celular, que começa em 9
    return null;
  }
  if (/^(\d)\1+$/.test(local)) return null;
  return `+${BR}${ddd}${local}`;
}

export function normalizePhone(input: string, defaultCountry: string = BR): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/[^\d\s()+\-.]/.test(trimmed)) return null;
  const hasPlus = trimmed.startsWith("+");
  let digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;

  if (hasPlus) {
    if (digits.startsWith(BR) && (digits.length === 12 || digits.length === 13)) {
      return normalizeBrazilNational(digits.slice(2));
    }
    if (digits.length < 8 || digits.length > 15) return null;
    return `+${digits}`;
  }

  if (defaultCountry !== BR) {
    if (digits.length < 6 || digits.length > 15 - defaultCountry.length) return null;
    return `+${defaultCountry}${digits.replace(/^0+/, "")}`;
  }

  // prefixo de discagem (0 antes do DDD)
  digits = digits.replace(/^0+/, "");
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith(BR)) {
    return normalizeBrazilNational(digits.slice(2));
  }
  return normalizeBrazilNational(digits);
}

function splitBrazil(e164: string): { ddd: string; local: string } | null {
  const m = /^\+55(\d{2})(\d{8,9})$/.exec(e164);
  if (!m) return null;
  return { ddd: m[1]!, local: m[2]! };
}

export function formatPhone(e164: string): string {
  const br = splitBrazil(e164);
  if (!br) return e164;
  const cut = br.local.length - 4;
  return `(${br.ddd}) ${br.local.slice(0, cut)}-${br.local.slice(cut)}`;
}

/** Para mostrar a quem abre um convite, sem expor o número inteiro. */
export function maskPhone(e164: string): string {
  const br = splitBrazil(e164);
  if (!br) return `${e164.slice(0, 4)}••••${e164.slice(-2)}`;
  const cut = br.local.length - 4;
  const head = br.local.slice(0, cut);
  return `(${br.ddd}) ${head[0]}${"•".repeat(head.length - 1)}-${br.local.slice(cut)}`;
}

export function whatsappNumber(e164: string): string {
  return e164.replace(/\D/g, "");
}
