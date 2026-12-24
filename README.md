# ![Rachaí](./.github/capa.jpg)

<p align="center">
  <a href="https://rachai.maonarodaweb.com.br/"><img src="./.github/botao.svg" alt="Entrar no Rachaí" width="168"></a><br><sub>Cadastro por convite.</sub>
</p>

Uma conta de restaurante, vários pedidos e uma dúvida no fim do jantar. Quanto cabe a cada pessoa? No Rachaí, o grupo pode montar a comanda ao vivo, registrar quem pagou e acompanhar os saldos entre amigos.

**React · TypeScript · Hono · Cloudflare Workers · D1**

## Como a conta é dividida

- O grupo registra os itens da comanda ou usa uma foto do recibo para ajudar no preenchimento.
- Os participantes acompanham a divisão ao vivo. Um Durable Object mantém a sessão compartilhada.
- As despesas ficam no histórico do grupo para consulta e acerto dos saldos.

## Por onde começar

Compare a [tela da comanda](rachai/src/app/routes/GroupComanda.tsx) com as [rotas da API](rachai/src/worker/routes/). As [migrações do banco](rachai/drizzle/) mostram como os dados são organizados.

## Rodar localmente

Use Node.js 22 ou superior. Dentro da pasta `rachai`, faça uma cópia de [`.dev.vars.example`](rachai/.dev.vars.example) com o nome `.dev.vars` e configure o código de instalação.

```sh
cd rachai
npm ci
npm run db:migrate:local
npm run dev
```

Na primeira abertura, use o valor de `SETUP_TOKEN` para criar a conta inicial. Para executar os testes, rode `npm test` na mesma pasta.

**Fotos de recibos** — A leitura por imagem usa Workers AI e envia a foto para a Cloudflare mesmo no modo local. Para experimentar, use um recibo fictício.

Veja o [guia completo do aplicativo](rachai/README.md) para configurar integrações e notificações.

---

[Mais projetos de Alexandre Iglesias Rodrigues](https://github.com/airodrigues)
