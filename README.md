# StoryFlow

Versão web responsiva do StoryFlow para gerenciar agenda, planos e parceiros pelo navegador. A aplicação está em [`web/`](./web/).

## Executar localmente

É necessário Node.js 20.19+:

```powershell
cd web
npm.cmd install
npm.cmd run dev
```

O Vite mostrará o endereço local para abrir no navegador. A aplicação inicia com sete categorias e 18 planos de exemplo; eventos e parceiros começam vazios.

## Publicar na Vercel

Importe o repositório na Vercel e defina `web` como **Root Directory**. O projeto usa os padrões do Vite: comando de build `npm run build` e diretório de saída `dist`.

## Login e persistência

- O login Supabase é obrigatório antes de abrir o app. Cada conta tem seus próprios planos, categorias, parceiros, eventos, condições e preferência de tema, protegidos por políticas RLS no banco.
- Contratos são guardados em um bucket privado do Supabase, com acesso restrito à conta dona do arquivo. A aplicação não usa armazenamento local do navegador como banco principal.
- No primeiro acesso, se houver dados antigos no navegador, a usuária escolhe explicitamente entre importar esses dados para sua conta ou começar do zero.
- Parceiros guardam a troca de serviço em texto livre. Eventos associados a eles ou à categoria **Parceiros** aparecem tanto na aba Parceiros quanto em **Próximos eventos** na Agenda. Permutas sem parceiro vinculado aparecem em uma seção própria na aba Parceiros.
- A categoria **Parceiros** aceita eventos sem plano pago e os encaminha para a aba Parceiros ao salvar.
- Eventos e parceiros podem ser excluídos após confirmação. Excluir um parceiro mantém seus eventos, removendo apenas o vínculo; excluir um evento também remove seu contrato armazenado na conta.
- A opção **Notificações** permite ativar Web Push na conta conectada. Os dados de lembretes necessários são enviados ao Supabase para programar os avisos.
- O envio usa Vercel Schedules e Queues. As notificações podem chegar com atraso e dependem de rede, permissão do sistema e disponibilidade do serviço; não há garantia de entrega. No iPhone/iPad, o app deve ser adicionado à Tela de Início com iOS/iPadOS 16.4 ou posterior.

### Preparar notificações push

1. O projeto Vercel deve manter `web` como **Root Directory** e estar conectado à integração Supabase.
2. Configure no Vercel os valores `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (Secret) e `VAPID_SUBJECT` (URL HTTPS do app). Nunca exponha a chave privada no navegador nem a registre no Git.
3. Garanta que o Supabase forneça `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL` e `SUPABASE_SECRET_KEY`. A chave `SUPABASE_SECRET_KEY` é exclusiva do servidor.
4. Aplique todas as migrações de `web/supabase/migrations` em ordem. Localmente, depois de vincular o projeto e executar `vercel env pull .env.local`, use `cd web` e `npm run db:migrate`. Se o certificado TLS do banco não for confiável na máquina, aplique os scripts pelo SQL Editor do Supabase; não desative a validação TLS.
5. No Supabase Auth, adicione a origem do app e as URLs locais/Preview usadas para confirmação de e-mail à lista de URLs permitidas.
6. Faça deploy na Vercel com Schedules e Queues habilitados. Para desenvolvimento, `npm run dev` inicia somente a interface Vite; use `vercel dev` a partir da raiz do repositório para executar também as rotas `/api`.

As variáveis necessárias estão listadas sem valores em [`web/.env.example`](./web/.env.example). Configure as URLs de redirecionamento de autenticação do Supabase para produção, desenvolvimento e Preview. O guia completo está em [`web/README.md`](./web/README.md).
