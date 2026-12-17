# Mesas da formatura

Mapa das mesas de uma formatura: cada formando tem uma cor e dá para ver em que mesa está cada convidado dele.
Sem contas: quem tem o link de edição pode mudar o plano.

Adaptado de [jgiancristofaro/Wedding-seating](https://github.com/jgiancristofaro/Wedding-seating), um planejador de
mesas de casamento. A pasta `docs/` descreve o projeto original.

## Rodar no computador

```bash
npm start            # instala as dependências e abre em http://localhost:5173
```

Sem Supabase, os planos ficam salvos só no navegador (modo local). Para testar com a nuvem, copie `.env.example`
para `.env.local` e preencha os dois valores públicos.

| Comando            | O que faz                                                |
| ------------------ | -------------------------------------------------------- |
| `npm run check`    | tipos, lint, formatação e testes unitários               |
| `npm run test:e2e` | testes no navegador, em computador e celular             |
| `npm run test:sql` | testa o banco em um Postgres local (precisa do Postgres) |
| `npm run build`    | gera a versão de produção em `dist/`                     |

## Publicar

1. **GitHub Pages:** repositório → _Settings → Pages → Source: GitHub Actions_.
2. **Supabase:** crie um projeto gratuito em https://supabase.com.
3. **Banco:** _SQL Editor → New query_ → cole todo o
   [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) → _Run_.
4. **Chaves:** em _Settings → API Keys_, copie a chave **publishable** (`sb_publishable_…`; a `anon` antiga está sendo
   desativada). O endereço é `https://<id do projeto>.supabase.co`. Nunca use a `secret` nem a `service_role`.
5. **Segredos no GitHub:** _Settings → Secrets and variables → Actions_: `VITE_SUPABASE_URL` e
   `VITE_SUPABASE_ANON_KEY`.
6. **Deploy:** _Actions → CI & deploy → Run workflow_. Se mudar os segredos, rode de novo.

A página inicial mostra se a nuvem está conectada ou o que deu errado.

O projeto gratuito do Supabase é pausado depois de cerca de uma semana sem uso. Os dados continuam lá: reative pelo
painel do Supabase.

## Lista de convidados

As listas entram por um backup JSON (_Abrir um backup_ na página inicial). Guarde os arquivos com nomes de pessoas em
`lista_convidados/`, que o git ignora.

## Segurança

- Quem tem o link de edição lê e muda tudo; quem tem o link para ver só lê. Os links não podem ser cancelados.
- O banco só responde a quem apresenta um link válido; a chave pública não lê as tabelas diretamente.
- O conteúdo não é criptografado de ponta a ponta: o Supabase consegue ler.
