import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { InviteInfo, InviteLink, Me, Person } from "../shared/schemas";
import { api, ApiError } from "./api";

export const chaves = {
  me: ["me"] as const,
  setup: ["setup"] as const,
  people: ["people"] as const,
  invite: (token: string) => ["invite", token] as const,
};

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
    onSuccess: () => qc.invalidateQueries({ queryKey: chaves.people }),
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
