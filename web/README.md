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

Os planos, categorias, parceiros, eventos e condições são persistidos no navegador. Parceiros guardam a troca de serviço em texto livre. Eventos da categoria `Parceiros` podem ser salvos sem plano pago e direcionam para a aba Parceiros. Eventos vinculados a um parceiro também aparecem nessa aba, separados da lista de serviços pagos da Agenda; sem parceiro cadastrado, ficam em uma seção própria. Eventos e parceiros podem ser excluídos após confirmação. Excluir um parceiro mantém seus eventos sem vínculo, e excluir um evento também apaga seu contrato do IndexedDB local. Nenhum dado é enviado a um servidor.

## Vercel

Selecione esta pasta (`web`) como Root Directory do projeto. O build usa `npm run build` e publica a pasta `dist`.
