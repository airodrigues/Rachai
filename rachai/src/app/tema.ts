import { useCallback, useState } from "react";

/**
 * Tema do app. "auto" segue o aparelho; "claro" e "escuro" valem só neste aparelho
 * e ficam guardados no navegador. A mesma chave é lida por um script em `index.html`,
 * antes de qualquer estilo, para a tela não piscar na cor errada ao abrir.
 */
export type Tema = "auto" | "claro" | "escuro";

const CHAVE = "rachai-tema";
const FUNDO = { claro: "#f3f5f7", escuro: "#0e1424" } as const;

export function lerTema(): Tema {
  try {
    const salvo = localStorage.getItem(CHAVE);
    return salvo === "claro" || salvo === "escuro" ? salvo : "auto";
  } catch {
    return "auto";
  }
}

export function aplicarTema(tema: Tema): void {
  const raiz = document.documentElement;
  if (tema === "auto") delete raiz.dataset.tema;
  else raiz.dataset.tema = tema;
  try {
    if (tema === "auto") localStorage.removeItem(CHAVE);
    else localStorage.setItem(CHAVE, tema);
  } catch {
    /* sem armazenamento (aba anônima): o tema vale até fechar */
  }
  // a cor da barra do navegador acompanha: cada <meta> guarda a cor original do seu modo
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.dataset.original ??= meta.content;
    meta.content = tema === "auto" ? meta.dataset.original : FUNDO[tema];
  }
}

export function useTema(): [Tema, (tema: Tema) => void] {
  const [tema, setTema] = useState<Tema>(lerTema);
  const escolher = useCallback((novo: Tema) => {
    aplicarTema(novo);
    setTema(novo);
  }, []);
  return [tema, escolher];
}
