# Rachaí — identidade visual

Decisão tomada em 2026-11-30 com a skill `frontend-design`. Os valores vivem em `rachai/src/app/styles/tokens.css`; este arquivo guarda o porquê.

## De onde vem

O assunto é rachar a conta entre família e amigos no Brasil. O mundo visual é o do papel que sempre fez esse trabalho: a comanda de bar, a caderneta de fiado da venda e a nota em três vias (branca, amarela e rosa) preenchida com caneta azul, com carimbo vermelho de "pago".

## Paleta

| Nome | Claro | Papel |
|---|---|---|
| papel | `#F3F5F7` | fundo do app, branco frio (não creme) |
| folha | `#FFFFFF` | superfícies |
| tinta | `#14213D` | texto |
| caneta | `#1D46C2` | cor de ação: azul de esferográfica |
| via amarela | `#FFE873` | a comanda de resumo, destaque único da tela |
| via rosa | `#FFC2CF` | apoio: avatares, selos |
| a receber | `#14794A` | saldo a seu favor |
| a pagar | `#C2372B` | saldo contra você; é o vermelho do carimbo |

No escuro, o fundo vira papel-carbono (`#0E1424`) e a comanda continua amarela, com tinta escura.

## Tipografia

- **Bricolage Grotesque** (variável, largura 75–100, peso até 800): títulos e valores em destaque, condensada e pesada como letreiro de boteco.
- **Atkinson Hyperlegible Next**: todo o resto. Foi desenhada para leitura fácil, com algarismos que não se confundem; o app é usado por avós e por crianças, e é feito de números.

## Forma

- Listas são linhas de caderneta: pautadas, sem cartões. A pauta separa pessoas e despesas.
- O único objeto com corpo de papel é a **comanda**: fundo amarelo, borda inferior picotada, valores grandes. Aparece uma vez por tela, no resumo.
- Raio varia com o objeto: papel 4 px, controles 12 px, avatares redondos.
- Sombra só sob papel solto (comanda, folha modal), curta e azulada.

## Movimento

- Um momento só: o carimbo "Quites" ao zerar um saldo.
- Folhas modais sobem de baixo no celular. Nada entra animado ao rolar.
- `prefers-reduced-motion` desliga tudo.

## Voz

Português do dia a dia, direto: "te deve", "você deve", "quites", "rachar". Frases em caixa normal. Botão diz o que acontece. Erro diz o que houve e o que fazer.

## O que evitar

Roxo e gradientes; cartões arredondados idênticos; rótulos em caixa alta; setas em botões; fonte monoespaçada para valores.
