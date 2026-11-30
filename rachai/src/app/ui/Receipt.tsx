import { Camera, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { mensagemDe } from "../api";
import { useReceiptAction } from "../queries";
import { t } from "../strings";
import { useToast } from "./bits";
import { Button } from "./Button";

const LADO_MAXIMO = 1600;

/**
 * Reduz a foto no próprio aparelho antes de enviar: foto de celular chega a
 * 10 MB, e um recibo legível cabe em poucas centenas de kB.
 */
async function reduzir(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * escala);
    canvas.height = Math.round(bitmap.height * escala);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.82));
    return blob ?? file;
  } catch {
    // formato que o navegador não decodifica: envia como veio e a API decide
    return file;
  }
}

export function Receipt({ expenseId, temRecibo, versao, bloqueado }: { expenseId: string; temRecibo: boolean; versao: number; bloqueado: boolean }) {
  const action = useReceiptAction(expenseId);
  const avisar = useToast();
  const entrada = useRef<HTMLInputElement>(null);
  const [preparando, setPreparando] = useState(false);
  const erro = (err: unknown) => avisar(mensagemDe(err), { erro: true });

  async function escolhido(file: File | undefined) {
    if (!file) return;
    setPreparando(true);
    try {
      const blob = await reduzir(file);
      action.mutate({ tipo: "enviar", blob }, { onSuccess: () => avisar(t.recibo.anexado), onError: erro });
    } finally {
      setPreparando(false);
    }
  }

  return (
    <section className="pagina__bloco secao">
      <h3>{t.recibo.titulo}</h3>
      {temRecibo && (
        <a href={`/api/expenses/${expenseId}/receipt?v=${versao}`} target="_blank" rel="noopener noreferrer">
          {/* `v` muda quando a despesa muda, para o navegador não mostrar a foto antiga */}
          <img className="recibo" src={`/api/expenses/${expenseId}/receipt?v=${versao}`} alt={t.recibo.alt} />
        </a>
      )}
      {!bloqueado && (
        <div className="linha-acoes">
          <Button variante="contorno" icone={<Camera />} ocupado={preparando || action.isPending} onClick={() => entrada.current?.click()}>
            {temRecibo ? t.recibo.trocar : t.recibo.anexar}
          </Button>
          {temRecibo && (
            <Button variante="quieto" icone={<Trash2 />} onClick={() => action.mutate({ tipo: "remover" }, { onSuccess: () => avisar(t.recibo.removido), onError: erro })}>
              {t.recibo.remover}
            </Button>
          )}
          <input
            ref={entrada}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              void escolhido(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      )}
    </section>
  );
}
