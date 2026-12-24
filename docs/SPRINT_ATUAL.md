# Sprint Atual — Rachaí

## Etapa em andamento
Validação em uso real no celular do novo layout **Comanda Brasileira Contemporânea v2**, **Tela de Gráficos** e **novos avatares**.

## Concluído (publicado em 2026-12-13 · versão `1de8122f-81d9-4c0a-b55b-158307283915`)
- Arquitetura de alternância `comanda` (padrão) e `pulso` (preservado) via `rachai-layout`.
- Card Comanda v2 (`GroupComanda.tsx`) com barra de gastos por pessoa, picote e link `Gráficos ›`.
- Tela `/grupos/:id/totais` (`TotalsPage.tsx`) com KPIs, Gastos por dia, Por pessoa (com média), Dia × Pessoa (`byDayPerson` na API, todos os dias com scroll horizontal e coluna de nomes fixa) e Por categoria.
- Folha `public/turma-2.webp` adicionada (32 avatares disponíveis).
- Contraste de `--pagar` no tema escuro ajustado para `#ffb3a7`.
- Seção **Modo de teste** exclusiva do administrador (`isOwner`) em `Conta` com limpeza total da base (`POST /api/admin/reset-test-data`, confirmação `LIMPAR`) preservando apenas a conta do administrador.
- Notificações Web Push aprimoradas para toda nova atividade: `renotify: true`, `urgency: "high"`, atualização automática em janelas abertas, `PushCard` também em `Grupos`, fechamento avisando pagadores e recebedores, e recorrência avisando todos os membros do grupo.
- Marcação automática de atividades como lidas ao clicar em itens de **Atividade** ou abrir a despesa/grupo diretamente, com atualização otimista do pontinho vermelho e sincronização via App Badging API.
- Suíte completa (`npm run typecheck` e 304 testes em `npm test`) validada antes do deploy.

## Versionamento
- Repositório privado criado e configurado como `origin`. A validação local passou na checagem de tipos, nos 304 testes e no build da PWA.

## Pendente / Próximos passos
- Testes manuais do usuário no celular (claro/escuro, gráficos, acertos e avatares).
- Opcional futuro: gerar `turma-3.webp` (+16 avatares) quando a cota de imagem resetar.
- Opcional futuro: expor seletor de layout (`comanda` ↔ `pulso`) em uma seção de administrador.
