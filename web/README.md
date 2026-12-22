# StoryFlow Web

Aplicação web responsiva em React + TypeScript + Vite. Interface em português do Brasil, baseada no esboço visual inicial.

## Desenvolvimento

```powershell
npm.cmd install
npm.cmd run dev
```

## Verificação

```powershell
npm.cmd run build
npm.cmd run lint
```

## Supabase, login e dados na nuvem

O login é obrigatório. Crie a conta ou entre com e-mail e senha antes de acessar a agenda. Cada conta tem um espaço de dados próprio, protegido por Row Level Security. Eventos, planos, categorias, parceiros, condições e preferência de tema são salvos no banco Supabase; nome e foto do perfil ficam associados aos metadados da conta, e a foto usa uma pasta privada do próprio usuário no bucket de arquivos. Senhas são gerenciadas pelo Supabase Auth. O navegador guarda somente a sessão de autenticação e caches técnicos do SDK, não a cópia principal dos dados de negócio.

1. Configure as variáveis de [`.env.example`](./.env.example) no `.env.local` da raiz do repositório (ou execute `vercel env pull .env.local` na raiz já vinculada). O Vite lê esse arquivo local. `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` são usadas no navegador. `SUPABASE_SECRET_KEY`, `POSTGRES_URL_NON_POOLING` e `VAPID_PRIVATE_KEY` são exclusivas do servidor/ambiente de desenvolvimento e nunca devem ser publicadas.
2. Aplique todas as migrações de [`supabase/migrations`](./supabase/migrations) em ordem. Com o projeto vinculado e as variáveis no `.env.local`, `npm run db:migrate` executa os arquivos SQL em ordem; também é possível executar os scripts pelo SQL Editor do Supabase. Se a validação TLS falhar, use o SQL Editor em vez de desativar a validação.
3. No Supabase Auth, configure as URLs do site e inclua origens de produção, desenvolvimento e Preview permitidas para confirmação de e-mail.
4. Ao entrar pela primeira vez, uma cópia local antiga (se houver) é detectada e a usuária pode importá-la explicitamente ou começar com dados novos. Os contratos antigos são copiados para o bucket privado antes da limpeza local.

O bucket privado `storyflow-contracts` limita arquivos a 50 MiB e permite PDF e imagens. Contratos e fotos de perfil são salvos sob pastas separadas por ID de usuário e protegidos pelas políticas de proprietário. A aba Contratos lista os anexos dos eventos e permite editar nome, data de assinatura, status e forma de pagamento; esses metadados ficam no workspace privado da conta. A exclusão de um evento remove também seu contrato, quando possível.

## Notificações push

Para receber avisos com o app fechado, configure `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (Secret) e `VAPID_SUBJECT` no servidor. Aplique também a migração `20261222000000_push_reminders.sql`. Faça deploy na Vercel com Schedules e Queues habilitados. `npm run dev` inicia apenas o Vite; `vercel dev` executado na raiz do repositório também executa as rotas `/api`.

Web Push depende de conexão e das permissões do aparelho, sem garantia absoluta de entrega. No iPhone/iPad, adicione o app à Tela de Início e use iOS/iPadOS 16.4 ou posterior.

## Vercel

Selecione esta pasta (`web`) como Root Directory do projeto. O build usa `npm run build` e publica a pasta `dist`.
