# Rachaí — PWA de divisão de despesas — desenho

Data: 2026-11-30. Estado: aprovado pelo dono e implementado (ver seção 11).

Legenda: **[decidido]** = decisão do dono do projeto na conversa. **[proposta]** = escolha minha, com o motivo; pode ser trocada.

## 1. Intenção

Construir um webapp instalável (PWA) equivalente em funcionalidade ao app Android de divisão de despesas cujo APK está em `splitwise-26-11-3.apk` (versão 26.11.3), para **teste e estudo**: entender como o app funciona, quais são suas limitações e como reproduzir o comportamento numa stack própria. **[decidido]**

É um equivalente funcional, não uma cópia: nome, marca, imagens e código são próprios. Não entra código decompilado, não entram assets do APK e o app não chama os servidores do original. **[proposta]** Motivo: o que interessa ao estudo é o comportamento; copiar código ou marca de terceiros traz risco sem ganho, e o próprio aviso da ferramenta de análise (REA) exclui esse uso.

## 2. Objetivos, não-objetivos e anti-objetivos

**Objetivos**
- Cobrir as funcionalidades do app que não são de pagamento (lista na seção 5). **[decidido]**
- Recriar na nossa API as regras que no original vivem no servidor: saldos, simplificação de dívidas, recorrência, sincronização. **[decidido]**
- Layout bonito e responsivo, com identidade própria, feito com a skill `frontend-design`; sem o visual genérico de IA (roxo, gradientes padrão). **[decidido]**
- Rodar inteiro na Cloudflare: Workers + D1. **[decidido]**
- Agenda de contatos, vínculo com WhatsApp e divisão ao vivo estão entre os recursos mais importantes e entram cedo. **[decidido]**
- O uso real de teste é com a família do dono; cada pessoa é identificada pelo número de celular e por um nome. **[decidido]**
- O app se chama **Rachaí**. **[decidido]**
- A família usa Android e iPhone; os dois precisam funcionar bem. **[decidido]**

**Não-objetivos**
- Tudo que é pagamento ou parceiro regulado: cartão, carteira digital, pagamento entre pessoas, pagamento por banco, importação de transações bancárias, assinatura paga, anúncios. **[decidido]**
- Login com Google, e-mail como identidade e qualquer envio de e-mail. **[proposta]** Motivo: a identidade é o celular e os convites vão por WhatsApp.
- Publicar mensagens sozinho num grupo de WhatsApp ou ler o grupo. Não existe caminho para isso sem a API comercial do WhatsApp; todo envio é um toque da pessoa.
- Paridade pixel a pixel com as telas do original.
- Planos pagos: tudo que no original é restrito ao plano Pro fica liberado. **[proposta]**

**Anti-objetivos** (falha mesmo que funcione)
- Saldo errado ou desatualizado. Dinheiro em ponto flutuante.
- Interface com cara de modelo pronto.
- Qualquer dependência dos servidores, da marca ou dos arquivos do app original.

## 3. Restrições

- **Banco D1 (SQLite).** Não há transação interativa: escritas atômicas vão em `batch()`. Não há tipo decimal. Limite de 10 GB por banco.
- **Workers.** Sem processo de longa duração; tarefas agendadas via Cron Triggers.
- **Agenda de contatos.** A API de seleção de contatos do navegador existe no Chrome para Android (desde a versão 80). No Safari do iPhone ela só funciona se a pessoa ligar uma opção experimental nos ajustes; em desktop não existe. (Fonte: tabela de compatibilidade da MDN, consultada em 2026-11-30.) Ela entrega só os contatos que a pessoa escolher, a cada uso; não dá acesso à agenda inteira.
- **Tempo real.** Durable Objects com SQLite e WebSocket estão disponíveis no plano gratuito do Workers (100 mil requisições por dia, contando mensagens de WebSocket).
- **PWA.** Sem biometria do sistema e sem leitura de recibo por ML Kit. Push, compartilhar-para-o-app e sincronização em segundo plano têm suporte desigual entre navegadores, sobretudo no iOS; cada um deve ser verificado na fase em que entrar.
- **Execução.** Sessões curtas, uma por assunto; implementação feita na própria sessão, sem subagentes por tarefa. **[decidido]** (instruções globais do dono)

## 4. O que a análise do APK mostrou

Fontes: leitura das tabelas de strings dos 7 arquivos DEX e do manifesto; e inventário de classes pelo REA 7.0.0 com JADX headless 0.8.0 (42.356 classes carregadas). Saídas em `analysis/`. Tudo é análise estática: mostra o que o cliente declara, não o que o servidor faz.

**Observado**
- App nativo Android (Kotlin, Compose), pacote `com.Splitwise.SplitwiseMobile`, banco local greenDAO, API em `secure.splitwise.com/api/v4.0`.
- Entidades locais: `Expense`, `Share`, `Group`, `GroupMember`, `GroupRepayment`, `Friendship`, `Person`, `Balance`, `ExpenseComment`, `Notification`, `Category`, `Currency`, `DefaultSplit`, `ExpenseTask`.
- `Share` guarda, por pessoa e despesa: `paidShare`, `owedShare`, `netBalance`.
- `Expense` guarda: `cost`, `currencyCode`, `date`, `description`, `notes`, `categoryId`, `groupId`, `payment` (indica acerto), `creationMethod`, `repeatInterval`, `nextRepeatTimestamp`, `emailReminderDaysInAdvance`, `receiptPath`, `guid`, autoria (`createdBy`, `updatedBy`, `deletedBy`) e `deletedAt`.
- `Group` guarda: `name`, `groupType`, `simplifyByDefault`, `inviteLink`, `whiteboard` com `whiteboardLockVersion`, `groupReminders`, `originalDebts`, `simplifiedDebts`, imagens de capa e avatar.
- `Friendship` tem `registrationStatus` com os valores `confirmed`, `invited`, `dummy`, `unsubscribed`.
- `ExpenseTask` é uma fila local de escritas pendentes com tipos `ADD`, `UPDATE`, `DELETE`, `UNDELETE`, `IMAGE`, `DELETE_IMAGE`.
- Chamadas de API não ligadas a pagamento: `addComment`, `addFriend`, `createFriends`, `createGroup`, `updateGroup`, `deleteGroup`, `addUsersToGroup`, `removeUserFromGroup`, `joinGroup`, `getGroupInviteData`, `revokeGroupInviteLink`, `updateGroupNotes`, `getExpense`, `updateExpense`, `getNotifications`, `sendReminder`, `getCategories`, `getCurrencies`, `scanReceipt`, `uploadImage`, `submitPushTokens`, `updateUser`, `mergeAccounts`, `authenticateUser`.
- Valores encontrados: intervalos `never`, `daily`, `weekly`, `fortnightly`, `monthly`, `yearly`; tipos de grupo `home`, `trip`, `couple`, `apartment`, `house`, `other`; métodos de divisão igual, valores exatos, percentuais, cotas, ajuste e por itens.
- Nomes ligados a exportação de planilha por grupo e por amigo, totais de grupo, conversão de moeda, convite por link e por QR, bloqueio por senha.

- **WhatsApp:** o app guarda um endereço de grupo (`whatsAppGroupUrl`) por grupo. Há dois caminhos: colar o link de convite de um grupo existente (`chat.whatsapp.com`), com um passo a passo de onde achá-lo; ou criar um grupo novo abrindo `https://api.whatsapp.com/create/group?participants=` com os telefones dos membros, o que exige telefone de todos. O servidor fornece um texto de descrição para o grupo. Tudo por links; nenhum sinal de API comercial do WhatsApp.
- **Divisão ao vivo:** a pessoa fotografa o recibo ou digita os itens, revisa itens e ajustes (taxa, gorjeta, desconto), dá um nome e envia. O servidor devolve uma sessão com `id`, `title`, `url`, `theme` e um indicador de login. A sessão é uma página web no servidor deles, aberta dentro do app e compartilhada por link (`/live_splits/*`); outras pessoas entram pelo link.
- **Telefone:** o app tem identidade por telefone com código de verificação (`identities/phones`, `sms_otp`), além do e-mail.
- **Contatos:** permissão de leitura da agenda, usada para escolher pessoas ao adicionar amigos e ao criar grupo de WhatsApp.

**Inferido** (plausível, não confirmado)
- A tela da sessão ao vivo (quem escolhe o quê, em tempo real) não está no APK, por ser uma página do servidor. O comportamento dela será desenho nosso.
- O servidor guarda só as partes pagas e devidas, e o cliente adivinha o método de divisão a partir delas: existe um método `guessSplitType` em `Expense` e nenhum campo de método.
- Os saldos e a lista de dívidas simplificadas chegam prontos do servidor (`originalDebts`, `simplifiedDebts`); o cliente só ajusta o saldo local enquanto há escrita pendente (`addExpenseToLocalBalance`).

**Desconhecido**
- O algoritmo de simplificação de dívidas, as regras de arredondamento, a origem das taxas de câmbio e o formato exato das respostas da API.

## 5. Funcionalidades

| Área | O que entra |
|---|---|
| Conta | Entrada por convite, login por celular e senha, perfil (nome, foto, moeda padrão), troca de senha |
| Pessoas | Amigos escolhidos da agenda ou digitados (nome e celular), pessoas sem conta ("placeholder"), convite por WhatsApp |
| WhatsApp | Vincular um grupo existente, criar grupo novo com os membros, abrir o grupo, enviar convite, despesa, saldo e lembrete com texto pronto |
| Divisão ao vivo | Lançar os itens de uma conta, compartilhar link ou QR, cada pessoa marca o que consumiu em tempo real, fechar e gerar a despesa |
| Grupos | Criar, editar, tipo do grupo, capa e avatar, membros, convite por link e QR, sair e excluir com restauração |
| Despesas | Criar, editar, excluir e restaurar; quem pagou (uma ou várias pessoas); categoria, data, notas, foto do recibo; fora de grupo (entre amigos) ou dentro |
| Divisão | Igual, valores exatos, percentuais, cotas, ajuste, por itens; divisão padrão por grupo |
| Saldos | Por amigo, por grupo e geral, separados por moeda; simplificação de dívidas por grupo |
| Acertos | Registrar pagamento em dinheiro entre duas pessoas; "acertar tudo" |
| Conversa | Comentários por despesa, feed de atividade, notificações não lidas |
| Grupo, extras | Notas do grupo com controle de edição concorrente, totais e gráficos, exportação CSV |
| Recorrência | Despesa que se repete (diária a anual) e lembrete antecipado |
| Lembretes | Lembrar alguém de um saldo; lembretes do grupo |
| Moedas | Lista de moedas, despesa em qualquer moeda, conversão de saldo |
| PWA | Instalável, leitura offline, fila de escrita offline, push |
| Recibo | Leitura automática do recibo para divisão por itens |

## 6. Abordagens

**Banco**
- **D1 — escolhida.** **[decidido]** É o banco SQL nativo do Workers e o que os outros apps do dono já usam (a conta tem 3 bancos D1 e nenhuma conexão externa).
- MySQL externo via Hyperdrive — descartada: exigiria hospedar um MySQL fora da Cloudflare; não há nenhum na conta.
- SQLite em Durable Objects — descartada: mais baixo nível, exige ferramental próprio que o D1 já traz.

**Aplicação**
- **Um Worker com API Hono + SPA React/Vite + `vite-plugin-pwa` — escolhida.** **[proposta, aceita junto com o D1]** App fica atrás de login, então renderização no servidor ajuda pouco; SPA casa melhor com cache e fila offline; um só deploy.
- React Router 7 ou TanStack Start com SSR — descartada: mais peças e o SSR atrapalha o offline.
- SvelteKit — descartada: bundle menor, mas sem ganho que justifique sair do ecossistema mais comum.

## 7. Desenho

### 7.1 Estrutura **[proposta]**

Um repositório, um Worker:

- `src/shared/` — regras puras, sem I/O: cálculo de divisão, saldos, simplificação, recorrência, e os esquemas Zod de entrada e saída. Usado pela API e pelo app.
- `src/worker/` — API Hono em `/api/*`, autenticação, acesso ao D1 com Drizzle, tarefas agendadas, e o Durable Object da divisão ao vivo.
- `src/app/` — SPA React, servida como assets estáticos pelo mesmo Worker.
- `drizzle/` — migrações SQL.

Bibliotecas: Hono, Drizzle ORM (driver D1), Zod, React, React Router (modo SPA), TanStack Query, `vite-plugin-pwa`, Vitest com `@cloudflare/vitest-pool-workers`. R2 para imagens.

### 7.2 Dinheiro **[proposta]**

- Valores em unidades mínimas inteiras da moeda (centavos), com a quantidade de casas por moeda vinda da tabela de moedas.
- Toda divisão fecha exatamente no total: a sobra de arredondamento é distribuída de forma determinística, um centavo por pessoa, na ordem de id.
- Invariantes verificadas na API a cada escrita: soma do pago = custo; soma do devido = custo.

### 7.3 Dados **[proposta]**

Tabelas: `users` (inclui placeholders, com `phone` único e `registration_status`), `sessions`, `invites`, `friendships`, `groups`, `group_members`, `expenses`, `shares`, `expense_items` e `expense_item_shares`, `comments`, `activity`, `categories`, `currencies`, `push_subscriptions`.

Diferenças deliberadas em relação ao original:
- `expenses.split_type` e `expenses.split_input` (JSON) guardam o método e os números digitados, para a edição reabrir do mesmo jeito. O original parece adivinhar.
- `expenses.guid` gerado no cliente e único: reenviar a mesma criação não duplica.
- Exclusão sempre lógica (`deleted_at`, `deleted_by`), com restauração.
- `updated_at` e um número de versão em tudo que é editável.

Identidade:
- Cada pessoa é um número de celular, guardado no formato internacional (E.164, padrão +55), mais um nome. O celular é único. **[decidido]**
- Não há cadastro aberto: só se entra por convite. O dono é criado na instalação. **[proposta]** Motivo: o teste é com a família, e isso dispensa proteção contra abuso.
- Adicionar alguém (da agenda ou digitando nome e celular) cria um placeholder: linha de `users` com `registration_status = dummy`, sem senha. Já dá para lançar despesas com essa pessoa.
- Convidar gera um link de uso único preso àquele celular, enviado pelo WhatsApp da própria pessoa que convida (`wa.me/<celular>` com o texto pronto). Quem abre o link define a senha; a mesma linha passa a `confirmed` e as `shares` não mudam.
- Receber o link no WhatsApp daquele número é a prova de posse do celular. Não há código por SMS. **[proposta]** Motivo: SMS exige um serviço pago; o link pelo WhatsApp dá a mesma garantia para uso em família.
- Login: celular e senha (mínimo de 6 caracteres), com bloqueio temporário após tentativas erradas seguidas.
- Esqueceu a senha: quem adicionou a pessoa, ou o dono, reenvia um link de redefinição pelo WhatsApp. (Mudou na implementação: o texto aprovado dizia "qualquer pessoa já ligada a ela". Como quem gera o link o vê, isso deixaria qualquer amigo assumir a conta. A mesma restrição vale para o convite.)
- Adicionar amigo é imediato, sem aceite, como no original.
- Os celulares são dados pessoais: só entram no banco os contatos que alguém escolheu adicionar, nunca a agenda inteira.

### 7.4 Saldos e simplificação **[proposta]**

- Saldo não é armazenado: é somado das `shares` na leitura (`pago − devido`, por pessoa e moeda). Motivo: sem transação interativa no D1, um saldo guardado pode divergir; somar é sempre correto e barato na escala de estudo.
- Quem deve a quem numa despesa: calcula-se o líquido de cada pessoa (`pago − devido`) e casam-se devedores com credores em ordem de id, até zerar. O resultado é derivado, nunca guardado.
- Dívidas "originais" de um grupo: soma, par a par e por moeda, do resultado acima em todas as despesas do grupo.
- Saldo com um amigo: soma das dívidas par a par entre os dois nas despesas fora de grupo e em cada grupo em comum; num grupo com simplificação ligada, vale a dívida simplificada daquele grupo.
- "Acertar tudo" entre duas pessoas cria um acerto por grupo e moeda em que haja saldo entre elas.
- Dívidas simplificadas: algoritmo guloso de liquidação (maior credor recebe do maior devedor) por grupo e moeda, que preserva o saldo líquido de cada pessoa e reduz o número de pagamentos. É nosso; o do original é desconhecido.
- Acerto é uma despesa com `payment = true`, uma pessoa paga e outra deve.

### 7.5 API **[proposta]**

REST em JSON sob `/api`. Sessão por cookie `HttpOnly` com token aleatório guardado com hash no D1; senha com hash por PBKDF2 da Web Crypto. Toda rota valida entrada com Zod e verifica se o usuário pertence ao grupo ou à amizade envolvida.

Edição concorrente: toda atualização envia a versão em que se baseou; se o registro mudou nesse meio-tempo, a API responde 409 e o app recarrega e pede para refazer. Vale para despesas, grupos e notas do grupo.

Não há endpoint de sincronização geral como o `get_main_data` do original: as telas consultam rotas específicas.

### 7.6 PWA e offline **[proposta]**

- O cliente é um cache de requisições (TanStack Query), não uma réplica local do banco, em todas as fases.
- Fase inicial: app instalável, shell em cache, e o cache de consultas persistido no IndexedDB para leitura offline.
- Fase 6: as escritas feitas offline entram numa fila persistida sobre o mesmo cache, no papel da `ExpenseTask` do original, e são reenviadas com o `guid` para não duplicar. Conflito na volta segue a regra de versão da seção 7.5.

### 7.7 Agenda de contatos **[proposta]**

- Onde o navegador oferece o seletor de contatos (Chrome no Android), o botão "escolher da agenda" abre o seletor do sistema e traz nome e celular dos escolhidos.
- Onde não oferece (iPhone, desktop), o mesmo lugar mostra duas saídas: digitar nome e celular, ou importar um arquivo de contato (`.vcf`) compartilhado a partir do app de contatos.
- Números são normalizados para E.164; se o número já existe no app, a pessoa existente é reaproveitada.
- Como há iPhones na família, o caminho sem seletor é de primeira classe, não um remendo: digitar nome e celular tem de ser rápido (um campo de nome, um de celular com máscara, adicionar vários em sequência), e a importação aceita um arquivo com vários contatos de uma vez.

### 7.8 WhatsApp **[proposta]**

Tudo por links, como no original:
- **Vincular grupo existente:** colar o link de convite `chat.whatsapp.com/...` nas configurações do grupo, com o passo a passo de onde achá-lo. O grupo ganha um botão "abrir no WhatsApp".
- **Criar grupo novo:** abrir o endereço de criação de grupo do WhatsApp com os celulares dos membros, e oferecer um texto de descrição pronto com o link do nosso grupo. O comportamento desse endereço num navegador (e no iPhone) precisa ser testado na fase; se não funcionar, fica só o vínculo por link.
- **Enviar:** convite, resumo de despesa, saldo e lembrete saem com texto pronto, para uma pessoa (`wa.me/<celular>`) ou para o seletor de conversas.
- Trocar e desvincular o grupo a qualquer momento.

### 7.9 Divisão ao vivo **[proposta]**

- Quem cria lança os itens da conta (nome e valor) e os ajustes (taxa de serviço, gorjeta, desconto), dá um nome e escolhe o grupo ou as pessoas.
- A sessão vira um link e um QR. Quem tem conta entra identificado; quem não tem informa o nome e entra como placeholder.
- Cada pessoa marca os itens que consumiu; um item marcado por várias pessoas é dividido entre elas. Todos veem as marcações e o próprio total mudando na hora.
- Ajustes são rateados na proporção do subtotal de cada pessoa.
- Quem criou fecha a sessão quando tudo estiver marcado; isso gera uma despesa com divisão por itens. Itens sem dono impedem o fechamento.
- Tecnicamente: um Durable Object por sessão, com WebSocket, guarda o estado e transmite as mudanças; no fechamento, grava a despesa no D1. Sessão não fechada expira em 24 horas.
- A leitura automática do recibo por foto entra depois, alimentando a mesma tela de itens.

### 7.10 Interface **[decidido o critério; proposta a forma]**

Direção visual definida com a skill `frontend-design` na primeira fase de telas, com maquetes para o dono escolher antes de construir. Requisitos: responsivo de celular a desktop, tema claro e escuro, interface só em pt-BR (textos num único arquivo, para permitir outro idioma depois), nada de roxo genérico. Navegação por abas no celular (amigos, grupos, atividade, conta) com botão de nova despesa sempre à mão; no desktop, barra lateral.

### 7.11 Testes **[proposta]**

- Regras de `src/shared/` escritas com teste antes do código: cada método de divisão, arredondamento, saldos, simplificação, recorrência.
- Rotas da API testadas contra D1 local.
- Fluxos principais conferidos no navegador ao fim de cada fase.

## 8. Fases

Cada fase tem seu próprio plano e sua própria sessão.

1. **Fundação.** Projeto, D1 e migrações, conta do dono, login por celular e senha, convite por link, shell PWA, direção visual e componentes base, deploy.
2. **Núcleo.** Amigos pela agenda ou digitados, placeholders, grupos, despesas com todos os métodos de divisão exceto por itens e em qualquer moeda da lista, saldos por moeda, acertos, exclusão e restauração.
3. **WhatsApp e colaboração.** Vincular e criar grupo de WhatsApp, envios com texto pronto, convite por link e QR, comentários, atividade e notificações, notas do grupo, divisão padrão, simplificação de dívidas.
4. **Divisão ao vivo.** Divisão por itens manual, sessão em tempo real por link e QR, fechamento em despesa.
5. **Extras.** Recorrência, lembretes (aviso no app e envio por WhatsApp com um toque), foto do recibo, totais e gráficos, exportação CSV, conversão de moeda só para exibição (não reescreve despesas).
6. **PWA avançado.** Fila de escrita offline, push (que passa a entregar também os lembretes), leitura automática de recibo.

Antes de cada fase, quem constrói inspeciona com o REA as classes do APK ligadas a ela. A inspeção é consulta: este documento prevalece. Se ela mostrar uma diferença de comportamento que importe, a diferença é levada ao dono como proposta de mudança, nunca aplicada em silêncio.

## 9. Limitações conhecidas

- A análise estática não revela regras do servidor; onde o original é desconhecido, o comportamento é nosso e pode diferir.
- Bloqueio do app por biometria não tem equivalente real numa PWA.
- No iPhone e no desktop não há seletor de agenda: a pessoa digita ou importa um arquivo de contato.
- O app não publica nem lê nada no WhatsApp sozinho; cada envio abre o WhatsApp com o texto pronto e a pessoa confirma.
- A posse do celular é comprovada pelo link recebido no WhatsApp, não por SMS; serve para família, não para público aberto.
- A tela da sessão ao vivo do original não está no APK; a nossa é desenho próprio.
- Push e instalação no iOS têm regras próprias, a verificar na fase 6. A instalação no iPhone (adicionar à tela de início pelo Safari) é conferida já na fase 1, num aparelho real.
- Conversão de moeda depende de uma fonte de taxas, a escolher na fase 5.
- Leitura automática de recibo depende de um serviço de OCR ou de um modelo de visão, a escolher na fase 6.

## 10. Em aberto

**Para o dono decidir**
- Nada pendente. Falta só a aprovação deste documento.

**Deixado para quem constrói**
- Nomes de rotas, colunas e componentes; índices; organização interna de cada pasta.
- Escolha da biblioteca de gráficos e do leitor de QR.
- Formato exato do endpoint de sincronização.

## 11. Estado da implementação (2026-11-30)

Código em `rachai/`, planos em `docs/superpowers/plans/`. Publicado em 2026-11-30 em `https://rachai.maonarodaweb.com.br` (Worker `rachai`, D1 `rachai`, R2 `rachai-recibos`), no plano gratuito do Workers.

**Feito**
- Conta do dono, login por celular e senha, convite e redefinição por link de WhatsApp, PWA instalável.
- Amigos (agenda no Chrome do Android, arquivo de contato, digitação; correção de nome e celular de quem ainda não tem conta), placeholders.
- Grupos, despesas com os cinco métodos de divisão, vários pagadores, moedas, saldos por moeda, acertos, acertar tudo, excluir e restaurar, simplificação de dívidas, divisão padrão do grupo.
- WhatsApp: vincular e criar grupo, envio de convite, despesa e lembrete. Convite de grupo por link e QR.
- Comentários, atividade com não lidas, notas do grupo com controle de versão.
- Divisão ao vivo com Durable Object e WebSocket, fechando em despesa por itens.
- Recorrência (Cron diário), exportação CSV, totais com gráficos, foto do recibo (R2), lembrete no app.
- Leitura offline do que já foi visto e fila de despesas lançadas sem conexão.
- Leitura de recibo por foto (Workers AI): preenche a nova despesa (nome, valor, data) e os itens da divisão ao vivo; é sempre sugestão a conferir.
- Botão de instalar o app na página inicial, na entrada e na Conta (janela do sistema no Android e computador, passo a passo no iPhone).
- Notificações no celular (Web Push) para tudo que entra no feed de atividade, com seção na Conta para ligar, testar e desligar.
- Participantes do grupo à vista na página do grupo e na lista de grupos; pessoa nova pode ser cadastrada já dentro do grupo. Botão de tema claro/escuro sempre na tela (barra do alto no celular, lateral no computador, tela de entrada).

**Não feito**
- Conversão de moeda.
- Entrega real de notificação e instalação em aparelho de verdade ainda não foram testadas (precisam do app publicado em HTTPS).
- Foto de perfil; capa e avatar de grupo.
- Lembrete antecipado da despesa recorrente; lembretes automáticos do grupo.
- Fila offline para edição, exclusão e acerto.
- Bloqueio do app por senha ou biometria.
- A inspeção do APK antes de cada fase (seção 8) foi feita só no início e para WhatsApp e divisão ao vivo.

**Diferenças em relação ao texto aprovado**
- Convite e redefinição de senha: só quem adicionou a pessoa, ou o dono (ver seção 7.3).
- Agenda de contatos e arquivo de contato retirados (decisão do dono em 2026-11-30): no Android dele o Chrome devolvia zero contatos em 0,6 s, mesmo numa página de teste isolada. Pessoas entram só digitando nome e celular.
- Entrada sem senha (pedido do dono em 2026-11-30): o link do convite abre a conta com um toque; a senha é opcional e pode ser criada depois na Conta. Sem senha, entrar em outro aparelho (ou no app instalado no iPhone) exige um link de acesso novo, enviado por quem adicionou a pessoa.
- Divisão ao vivo: quem não tem conta entra como placeholder acrescentado por quem criou a sessão, que marca por ela; não há entrada anônima digitando o nome.
- Recorrência vale só daqui para a frente: ligar a repetição numa despesa antiga não gera o passado.
- Categorias e moedas são listas fixas no código, não tabelas.
