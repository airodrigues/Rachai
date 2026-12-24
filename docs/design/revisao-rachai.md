# Rachaí · Revisão e proposta de produto

12 de dezembro de 2026 · [Abrir a prévia interativa](previa/Rachai-Postal-Pulso.html)

## A decisão principal

O grupo é o ponto de partida. Durante uma viagem, a pergunta é “quem entrou nesta despesa?”. Na volta, é “para quem faço o Pix?”. A primeira tela mostra as pessoas, as despesas recentes e os saldos provisórios. O fechamento transforma esses saldos em instruções individuais de pagamento.

Recomendo preservar React, TypeScript, as regras de divisão, os dados existentes e a API no Workers. A mudança mais importante está na navegação, na apresentação e no ciclo de vida do grupo. Uma troca de framework exigiria refazer partes já testadas e ainda deixaria essas decisões de produto em aberto.

## Experimente a viagem de quatro amigos

Abra a prévia no navegador. Clique em **Compras no mercado** e compare com **Jantar em Ipanema**. Em **Nova despesa**, altere o pagador e desmarque duas pessoas. O pagador pode ficar fora da divisão. Em **Encerrar grupo**, confira as transferências e abra a mensagem de Davi. O menu de três pontos dá acesso à chave Pix de exemplo. **Reiniciar** repõe a viagem original.

| Despesa | Quem pagou | Quem dividiu | Valor |
| --- | --- | --- | ---: |
| Mercado | Marina | Marina e Bia | R$ 160,00 |
| Jantar | Caio | Os quatro | R$ 360,00 |
| Uber | Davi | Bia e Davi | R$ 80,00 |
| Hospedagem | Marina | Os quatro | R$ 880,00 |

| Pessoa | Pagou | Consumiu | Saldo no fechamento |
| --- | ---: | ---: | ---: |
| Marina | R$ 1.040,00 | R$ 390,00 | Recebe R$ 650,00 |
| Caio | R$ 360,00 | R$ 310,00 | Recebe R$ 50,00 |
| Bia | R$ 0,00 | R$ 430,00 | Paga R$ 430,00 |
| Davi | R$ 80,00 | R$ 350,00 | Paga R$ 270,00 |

Os R$ 1.480,00 pagos batem com o consumo. Bia paga R$ 430,00 a Marina. Davi paga R$ 220,00 a Marina e R$ 50,00 a Caio. O cálculo compensa as dívidas dentro do grupo. Uma pessoa pode acabar pagando a alguém que não pagou diretamente uma despesa dela. **Como chegamos a esse valor?** deve mostrar a conta individual em produção.

A prévia funciona em memória, em reais, com quatro perfis fictícios, datas de exemplo, um pagador por despesa e divisão igual ou por valores. A escolha de tema fica no navegador. As chaves, os avisos e as confirmações são simulados. Não use dados reais. Ver a mensagem de outra pessoa é um recurso de demonstração.

## O que a revisão encontrou

| Prioridade | Constatação | Mudança recomendada |
| --- | --- | --- |
| Antes de pedir Pix | [O resumo](../../rachai/src/app/routes/FriendsPage.tsx) interpreta a soma líquida zero como “Ninguém deve nada a ninguém”. Reproduzi na [API](../../rachai/src/worker/routes/balances.ts) dois saldos de R$ 50,00 em sentidos opostos e um total vazio. | Somar a pagar e a receber separadamente por moeda e grupo antes de compensar contatos. Reservar “Tudo em dia” para ausência de pendências. |
| Antes de pedir Pix | [Fechar a divisão ao vivo](../../rachai/src/worker/routes/live.ts) cria uma despesa. [Registrar acerto](../../rachai/src/worker/routes/expenses.ts) já altera os saldos. Em um grupo, a verificação atual admite lançamentos entre outros membros. | Criar um fechamento próprio, registrar as transferências pendentes e permitir que o destinatário confirme o recebimento uma única vez. |
| Antes de pedir Pix | [Avisos de despesas](../../rachai/src/worker/routes/expenses.ts) incluem o grupo inteiro. [O lembrete](../../rachai/src/worker/routes/extras.ts) não tem chave nem valor. A [atividade](../../rachai/src/worker/lib/activity.ts) pode falhar após a gravação. | Criar mensagens privadas por devedor na mesma operação do fechamento. Nunca anexar chaves ao evento geral. |
| Antes de usar chaves reais | Quem adicionou um amigo ou o dono pode gerar e ver um [link de recuperação](../../rachai/src/worker/routes/people.ts) que [abre a sessão](../../rachai/src/worker/routes/invites.ts). O vínculo depende de confiança. | Separar convites de recuperação. Para mudar a chave, exigir comprovação pelo titular, avisá-lo da mudança e revisar o acesso a contas já existentes. |
| Confiabilidade | [A fila offline](../../rachai/src/app/offline.tsx) ignora erros de gravação. A interface pode dizer que uma despesa foi guardada quando a gravação falhou. A fila local pode ser apagada na saída da conta. | Só confirmar depois de gravar. Manter o formulário em caso de falha, separar filas por conta e avisar antes de sair com itens pendentes. |
| Experiência | A entrada abre em Amigos. [O grupo](../../rachai/src/app/routes/GroupPage.tsx) coloca administração, exportação e notas antes das despesas. [O formulário](../../rachai/src/app/routes/ExpenseFormPage.tsx) apresenta repetição, categoria e moeda no fluxo comum. | Abrir nos grupos. Dar destaque a valor, descrição, pagador e participantes. Reunir opções avançadas em “Mais detalhes”. Manter recibos, vários pagadores, porcentagens, cotas, ajustes e divisão ao vivo. |
| Desempenho | [As rotas](../../rachai/src/app/App.tsx) entram juntas no pacote inicial. O build sinaliza 511,68 kB de JavaScript no pacote principal antes da compactação. [Os saldos](../../rachai/src/worker/lib/ledger.ts) releem o histórico e fazem consultas adicionais por grupo simplificado. | Carregar telas secundárias sob demanda e medir leituras do D1 com históricos maiores. Usar o fechamento gravado para grupos encerrados. |

## Como levar o fluxo para o Worker

1. **Grupo aberto.** Os participantes lançam e corrigem despesas. Preservar o cálculo em centavos de [split.ts](../../rachai/src/shared/split.ts) e a simplificação determinística de [balances.ts](../../rachai/src/shared/balances.ts). O total gasto exclui acertos. Não misturar moedas ou viagens.
2. **Conferência.** Proponho que o organizador feche o grupo. Exibir o que cada pessoa pagou, sua parte e as transferências previstas. Avisar sobre divisões ao vivo, recorrências e itens locais ainda sem sincronizar. O servidor não conhece a fila de outro aparelho desconectado. Se uma despesa atrasada chegar, devolver conflito e preservar o rascunho.
3. **Chaves.** Cada pessoa cadastra sua própria chave. Se alguém que vai receber estiver sem chave, pedir o cadastro antes do envio. Para pessoas sem conta, indicar explicitamente a necessidade de compartilhar pelo WhatsApp. Solicitar Pix apenas para BRL. Outras moedas continuam separadas, sem conversão presumida.
4. **Fechamento.** Revalidar no servidor a versão do grupo, as despesas e as chaves. Hoje a criação de despesa atualiza a data do grupo, sem garantir uma nova versão financeira. Incrementar a versão em toda mudança que afete os saldos. Gravar em lote atômico no D1 o fechamento, transferências, mensagens privadas e tarefas de entrega. Condicionar todas as gravações à versão conferida. Repetir a ação deve devolver o mesmo resultado. Bloquear também alterações por recorrência, edição, restauração e fechamento ao vivo.
5. **Entrega.** Uma mensagem interna por devedor, com valores, nomes e chaves de quem deve receber. Usar identificadores na fila. Web Push opcional avisa que há um acerto no app, sem expor a chave na tela bloqueada. No WhatsApp, a pessoa revisa o texto individual e confirma o envio. Evitar chaves em logs, URLs, cache offline geral e notificações públicas. Uma alteração de chave exige revisão das instruções pendentes.
6. **Recebimento.** Manter as transferências fixas depois do fechamento para que uma confirmação não troque o destinatário de outra. Só o credor confirma o que recebeu. Vincular a confirmação a um único lançamento e impedir duplicações. A viagem continua disponível para consulta. Nenhum banco é conectado e o Rachaí não movimenta dinheiro.

## Cloudflare e custos

- O [projeto](../../rachai/wrangler.jsonc) já usa Workers, D1, R2 para recibos, Durable Objects para sessões ao vivo, Cron para recorrências, Workers AI e logs. Manter os mesmos recursos e isolar homologação de produção. Revisar a configuração de autenticação herdada do plano gratuito ao migrar.
- [Workers Paid](https://developers.cloudflare.com/workers/platform/pricing/) parte de US$ 5 por mês, inclui 10 milhões de requisições dinâmicas e 30 milhões de milissegundos de CPU por mês. Arquivos estáticos têm requisições gratuitas. O preço base não é um teto para a conta.
- [Queues](https://developers.cloudflare.com/queues/platform/pricing/) inclui 1 milhão de operações mensais no plano pago. Usar para tentativas de push, com tarefas persistidas no D1 e reconciliação por Cron. [Entregas podem se repetir](https://developers.cloudflare.com/queues/reference/delivery-guarantees/). Deduplicar por identificador de fechamento, pessoa e canal.
- [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) cobra excedentes após 10 mil neurônios diários no plano pago. Limitar leituras de recibo, acompanhar consumo e manter entrada manual. O comportamento descrito para o plano gratuito no README não protege contra excedentes no pago.

## Verificação e próximos passos

O typecheck, os 263 testes existentes e o build passaram localmente. O build também avisa que a importação dinâmica do módulo offline não o separa do pacote inicial. Os testes usam substitutos para IA e push. A análise considerou o código do Rachaí, as migrações, a documentação, a configuração de implantação e os resultados locais da análise do APK. REA e o APK são referências externas ao produto. Não houve nova engenharia reversa, publicação, migração remota ou auditoria da conta Cloudflare.

Na primeira implementação, testar a viagem acima de ponta a ponta, além de centavos indivisíveis, pagador fora da divisão, saldo líquido zero com pendências, chave ausente, dois fechamentos simultâneos, despesa atrasada, permissão por destinatário, falha e repetição de entrega e confirmação duplicada. Validar instalação e push em Android e iPhone reais antes do lançamento.
