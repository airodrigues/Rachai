import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  BalancesOverview,
  ExpenseDto,
  ExpenseInput,
  ExpenseList,
  FriendDetail,
  GroupDetail,
  GroupSummary,
  InviteInfo,
  InviteLink,
  Me,
  PaymentInput,
  Person,
} from "../shared/schemas";
import { api, ApiError } from "./api";

export const chaves = {
  me: ["me"] as const,
  setup: ["setup"] as const,
  people: ["people"] as const,
  invite: (token: string) => ["invite", token] as const,
  balances: ["balances"] as const,
  friend: (id: string) => ["friend", id] as const,
  groups: ["groups"] as const,
  group: (id: string) => ["group", id] as const,
  expenses: (filtro: ExpenseFilter) => ["expenses", filtro] as const,
  expense: (id: string) => ["expense", id] as const,
};

export type ExpenseFilter = { groupId?: string; friendId?: string; deleted?: boolean };

/** Tudo que depende de despesas, grupos ou pessoas. Qualquer escrita invalida o conjunto. */
const LIVRO = new Set(["balances", "friend", "groups", "group", "expenses", "expense", "people"]);

export function useRefreshLedger() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ predicate: (q) => LIVRO.has(String(q.queryKey[0])) });
}

/** Quem está logado; `null` quando não há sessão. */
export function useMe() {
  return useQuery({
    queryKey: chaves.me,
    queryFn: async (): Promise<Me | null> => {
      try {
        return (await api<{ user: Me }>("/me")).user;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    staleTime: 60_000,
  });
}

export function useSetupStatus() {
  return useQuery({
    queryKey: chaves.setup,
    queryFn: () => api<{ needsSetup: boolean }>("/setup/status"),
    staleTime: Infinity,
  });
}

/** Depois de entrar ou sair, tudo que estava em cache é de outra sessão. */
function useSessionChange() {
  const qc = useQueryClient();
  return (user: Me | null) => {
    // `me` é atualizado no lugar (a tela que o observa continua montada); o resto é descartado
    qc.setQueryData(chaves.me, user);
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" && q.queryKey[0] !== "setup" });
    void qc.invalidateQueries({ queryKey: chaves.setup });
  };
}

export function useLogin() {
  const changed = useSessionChange();
  return useMutation({
    mutationFn: (body: { phone: string; password: string }) => api<{ user: Me }>("/auth/login", { body }),
    onSuccess: (res) => changed(res.user),
  });
}

export function useSetup() {
  const changed = useSessionChange();
  return useMutation({
    mutationFn: (body: { token: string; name: string; phone: string; password: string }) =>
      api<{ user: Me }>("/setup", { body }),
    onSuccess: (res) => changed(res.user),
  });
}

export function useLogout() {
  const changed = useSessionChange();
  return useMutation({
    mutationFn: () => api<{ ok: true }>("/auth/logout", { method: "POST" }),
    onSuccess: () => changed(null),
  });
}

export function useUpdateMe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name?: string; defaultCurrency?: string }) => api<{ user: Me }>("/me", { method: "PATCH", body }),
    onSuccess: (res) => qc.setQueryData(chaves.me, res.user),
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (body: { current: string; next: string }) => api<{ ok: true }>("/me/password", { body }),
  });
}

export function usePeople() {
  return useQuery({
    queryKey: chaves.people,
    queryFn: async () => (await api<{ people: Person[] }>("/people")).people,
  });
}

export function useAddPerson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; phone?: string }) =>
      api<{ person: Person; created: boolean }>("/people", { body }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: chaves.people });
      void qc.invalidateQueries({ queryKey: chaves.balances });
    },
  });
}

export function useInvitePerson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (personId: string) => api<InviteLink>(`/people/${personId}/invite`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: chaves.people }),
  });
}

export function useInviteInfo(token: string) {
  return useQuery({
    queryKey: chaves.invite(token),
    queryFn: () => api<InviteInfo>(`/invites/${token}`),
    retry: false,
    staleTime: Infinity,
  });
}

export function useAcceptInvite(token: string) {
  const changed = useSessionChange();
  return useMutation({
    mutationFn: (body: { password: string }) => api<{ user: Me }>(`/invites/${token}/accept`, { body }),
    onSuccess: (res) => changed(res.user),
  });
}

/* ---------- Saldos ---------- */

export function useBalances() {
  return useQuery({ queryKey: chaves.balances, queryFn: () => api<BalancesOverview>("/balances") });
}

export function useFriend(id: string) {
  return useQuery({ queryKey: chaves.friend(id), queryFn: () => api<FriendDetail>(`/friends/${id}`), retry: false });
}

/* ---------- Grupos ---------- */

export function useGroups() {
  return useQuery({
    queryKey: chaves.groups,
    queryFn: () => api<{ groups: GroupSummary[]; deleted: GroupSummary[] }>("/groups"),
  });
}

export function useGroup(id: string) {
  return useQuery({
    queryKey: chaves.group(id),
    queryFn: async () => (await api<{ group: GroupDetail }>(`/groups/${id}`)).group,
    enabled: id !== "",
    retry: false,
  });
}

export function useCreateGroup() {
  const refresh = useRefreshLedger();
  return useMutation({
    mutationFn: (body: { name: string; groupType: string; memberIds: string[] }) =>
      api<{ group: GroupDetail }>("/groups", { body }),
    onSuccess: refresh,
  });
}

export function useGroupAction(groupId: string) {
  const refresh = useRefreshLedger();
  return useMutation({
    mutationFn: (
      acao:
        | { tipo: "editar"; body: { name?: string; groupType?: string; simplifyByDefault?: boolean; version: number } }
        | { tipo: "adicionar"; personId: string }
        | { tipo: "remover"; userId: string }
        | { tipo: "excluir" }
        | { tipo: "restaurar" },
    ) => {
      switch (acao.tipo) {
        case "editar":
          return api<unknown>(`/groups/${groupId}`, { method: "PATCH", body: acao.body });
        case "adicionar":
          return api<unknown>(`/groups/${groupId}/members`, { body: { personId: acao.personId } });
        case "remover":
          return api<unknown>(`/groups/${groupId}/members/${acao.userId}`, { method: "DELETE" });
        case "excluir":
          return api<unknown>(`/groups/${groupId}`, { method: "DELETE" });
        case "restaurar":
          return api<unknown>(`/groups/${groupId}/restore`, { method: "POST" });
      }
    },
    onSettled: refresh,
  });
}

/* ---------- Despesas e acertos ---------- */

export function useExpenses(filtro: ExpenseFilter, ativo = true) {
  const params = new URLSearchParams();
  if (filtro.groupId) params.set("groupId", filtro.groupId);
  if (filtro.friendId) params.set("friendId", filtro.friendId);
  if (filtro.deleted) params.set("deleted", "1");
  const qs = params.toString();
  return useQuery({
    queryKey: chaves.expenses(filtro),
    queryFn: () => api<ExpenseList>(`/expenses${qs ? `?${qs}` : ""}`),
    enabled: ativo,
  });
}

type ExpenseReply = { expense: ExpenseDto; people: Person[] };

export function useExpense(id: string | undefined) {
  return useQuery({
    queryKey: chaves.expense(id ?? ""),
    queryFn: () => api<ExpenseReply>(`/expenses/${id}`),
    enabled: !!id,
    retry: false,
  });
}

export function useSaveExpense(id?: string) {
  const refresh = useRefreshLedger();
  return useMutation({
    mutationFn: (body: ExpenseInput) =>
      id ? api<ExpenseReply>(`/expenses/${id}`, { method: "PUT", body }) : api<ExpenseReply>("/expenses", { body }),
    onSettled: refresh,
  });
}

export function useExpenseDeletion(id: string) {
  const refresh = useRefreshLedger();
  return useMutation({
    mutationFn: (excluir: boolean) =>
      excluir
        ? api<ExpenseReply>(`/expenses/${id}`, { method: "DELETE" })
        : api<ExpenseReply>(`/expenses/${id}/restore`, { method: "POST" }),
    onSettled: refresh,
  });
}

export function useCreatePayment() {
  const refresh = useRefreshLedger();
  return useMutation({
    mutationFn: (body: PaymentInput) => api<ExpenseReply>("/payments", { body }),
    onSettled: refresh,
  });
}
