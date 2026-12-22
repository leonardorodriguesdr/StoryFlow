# StoryFlow

Versão web responsiva do StoryFlow para testar a agenda, os planos e os parceiros pelo navegador. A implementação web fica em [`web/`](./web/); o protótipo SwiftUI original continua em `Storymaker/` como referência.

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

## Persistência e limites desta versão

- Cadastros ficam no `localStorage` deste navegador e os contratos no `IndexedDB` deste navegador. Não há conta, sincronização entre dispositivos nem backend; limpar os dados do navegador remove os dados locais.
- Parceiros guardam a troca de serviço em texto livre. Eventos associados a eles ou à categoria **Parceiros** aparecem na aba Parceiros, separados da lista de serviços pagos da Agenda. Permutas sem parceiro vinculado aparecem em uma seção própria.
- A categoria **Parceiros** aceita eventos sem plano pago e os encaminha para a aba Parceiros ao salvar.
- Eventos e parceiros podem ser excluídos após confirmação. Excluir um parceiro mantém seus eventos, removendo apenas o vínculo; excluir um evento também remove seu contrato armazenado localmente.
- Os lembretes usam a API de notificações do navegador e dependem da permissão e da página permanecer aberta. Notificações confiáveis com a página fechada exigem uma implementação adicional de push/PWA.
- A Vercel hospeda o site, mas não transforma este webapp em um app iOS nativo.
