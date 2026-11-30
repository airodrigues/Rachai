import { Navigate, Route, Routes } from "react-router";
import { mensagemDe } from "./api";
import { useMe } from "./queries";
import { AccountPage } from "./routes/AccountPage";
import { FriendsPage } from "./routes/FriendsPage";
import { InvitePage } from "./routes/InvitePage";
import { LoginPage } from "./routes/LoginPage";
import { ActivityPage, GroupsPage } from "./routes/Placeholders";
import { SetupPage } from "./routes/SetupPage";
import { AppShell } from "./shell/AppShell";
import { Loading } from "./ui/bits";

export function App() {
  const me = useMe();

  if (me.isPending) return <Loading />;
  if (me.isError) {
    return (
      <div className="carregando">
        <p className="aviso" role="alert">{mensagemDe(me.error)}</p>
      </div>
    );
  }

  const user = me.data;

  return (
    <Routes>
      {/* o link de convite vale mesmo para quem já está logado em outra conta */}
      <Route path="/convite/:token" element={<InvitePage />} />
      {user ? (
        <Route element={<AppShell me={user} />}>
          <Route path="/amigos" element={<FriendsPage />} />
          <Route path="/grupos" element={<GroupsPage />} />
          <Route path="/atividade" element={<ActivityPage />} />
          <Route path="/conta" element={<AccountPage me={user} />} />
          <Route path="*" element={<Navigate to="/amigos" replace />} />
        </Route>
      ) : (
        <>
          <Route path="/entrar" element={<LoginPage />} />
          <Route path="/instalar" element={<SetupPage />} />
          <Route path="*" element={<Navigate to="/entrar" replace />} />
        </>
      )}
    </Routes>
  );
}
