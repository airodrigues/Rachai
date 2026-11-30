import { Activity, UsersRound } from "lucide-react";
import { t } from "../strings";
import { EmptyState } from "../ui/bits";

export function GroupsPage() {
  return (
    <>
      <header className="pagina__topo">
        <h1>{t.grupos.titulo}</h1>
      </header>
      <EmptyState icone={<UsersRound />} titulo={t.grupos.vazioTitulo}>
        {t.grupos.vazioTexto}
      </EmptyState>
    </>
  );
}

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
