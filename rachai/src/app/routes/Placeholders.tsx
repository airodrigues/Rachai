import { Activity } from "lucide-react";
import { t } from "../strings";
import { EmptyState } from "../ui/bits";

export function ActivityPage() {
  return (
    <>
      <header className="pagina__topo">
        <h1>{t.atividade.titulo}</h1>
      </header>
      <EmptyState icone={<Activity />} titulo={t.atividade.vazioTitulo}>
        {t.atividade.vazioTexto}
      </EmptyState>
    </>
  );
}
