import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { t } from "../strings";
import { IconButton } from "./Button";

/** Folha modal: sobe de baixo no celular, centralizada em telas largas. */
export function Sheet({
  aberta,
  aoFechar,
  titulo,
  children,
}: {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const tituloId = useId();
  const queremAberta = useRef(aberta);
  queremAberta.current = aberta;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (aberta && !dialog.open) {
      dialog.showModal();
      // showModal foca o primeiro elemento focável, que é o botão de fechar; o certo é o primeiro campo
      // (o seletor de arquivo escondido não conta: focá-lo não faz nada e o foco ficaria no fechar)
      dialog.querySelector<HTMLElement>("input:not([readonly]):not([type=file]):not([hidden]), select, textarea")?.focus();
    }
    if (!aberta && dialog.open) dialog.close();
  }, [aberta]);

  return (
    <dialog
      ref={ref}
      className="folha"
      aria-labelledby={tituloId}
      onClose={() => {
        // Fechada de propósito por um instante (ver `pausarFolha`): ninguém é avisado. O aviso de
        // "fechou" do navegador pode chegar atrasado, com a folha já de volta: aberta, ele não vale.
        if (ref.current?.dataset.pausada || ref.current?.open) return;
        aoFechar();
        // Se quem controla a folha recusou o fechamento (por exemplo, enquanto o seletor de
        // contatos do sistema está na frente), ela volta a abrir em vez de sumir sozinha.
        setTimeout(() => {
          const dialog = ref.current;
          if (dialog && queremAberta.current && !dialog.open) dialog.showModal();
          // (a espera dá tempo de quem controla a folha registrar que ela fechou)
        }, 150);
      }}
      onClick={(e) => {
        // clique no véu (fora do conteúdo) fecha
        if (e.target === ref.current) aoFechar();
      }}
    >
      {aberta && (
        <>
          <div className="folha__topo">
            <h2 id={tituloId}>{titulo}</h2>
            <IconButton rotulo={t.app.fechar} onClick={aoFechar}>
              <X aria-hidden="true" />
            </IconButton>
          </div>
          <div className="folha__corpo">{children}</div>
        </>
      )}
    </dialog>
  );
}

/**
 * Tira a folha aberta da frente sem fechá-la de verdade e devolve a função que a traz de volta.
 * Serve para abrir uma janela do sistema (o seletor de contatos) sem uma folha modal por cima da página.
 */
export function pausarFolha(): () => void {
  const dialog = document.querySelector<HTMLDialogElement>("dialog.folha[open]");
  if (!dialog) return () => undefined;
  dialog.dataset.pausada = "1";
  dialog.close();
  return () => {
    if (!dialog.open && dialog.isConnected) dialog.showModal();
    delete dialog.dataset.pausada;
  };
}
