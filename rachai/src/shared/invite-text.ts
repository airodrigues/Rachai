import type { InviteKind } from "./schemas";
import { whatsappNumber } from "./phone";

/** Texto que vai pronto na conversa do WhatsApp. */
export function inviteMessage(kind: InviteKind, inviterName: string, url: string): string {
  if (kind === "reset") {
    return `Aqui está o link para você criar uma senha nova no Rachaí:\n${url}\n\nEle vale por 1 hora e só pode ser usado uma vez.`;
  }
  return `${inviterName} te chamou para dividir as contas no Rachaí.\nCrie sua senha por este link:\n${url}\n\nEle vale por 7 dias e só pode ser usado uma vez.`;
}

/** Abre a conversa com aquele número já com o texto digitado. */
export function whatsappLink(phoneE164: string, text: string): string {
  return `https://wa.me/${whatsappNumber(phoneE164)}?text=${encodeURIComponent(text)}`;
}

/** Abre o WhatsApp para a pessoa escolher a conversa. */
export function whatsappShareLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
