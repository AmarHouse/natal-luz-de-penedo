# Guia de Publicação no Cloudflare Pages — Natal Luz de Penedo

Este projeto é um aplicativo web estático (**React + Vite + Three.js**), 100% executado no navegador (não precisa de banco de dados, servidor Node em produção nem chaves de API externas). Isso torna o **Cloudflare Pages** ideal, gratuito e extremamente rápido para hospedá-lo.

---

## Arquivos já configurados no projeto

- `package.json`: script `"build:cloudflare": "vite build"` que gera os arquivos finais em `dist/`.
- `wrangler.toml`: define `name = "natal-luz-de-penedo"` e `pages_build_output_dir = "dist"`.
- `public/_redirects`: garante roteamento SPA (`/* /index.html 200`).
- `public/_headers`: aplica cabeçalhos de segurança e cache de longo prazo para os bundles em `/assets/*`.

---

## Opção 1 — Publicação via Painel do Cloudflare (GitHub / GitLab)

1. Suba o repositório deste projeto para o **GitHub** ou **GitLab**.
2. Acesse o **Cloudflare Dashboard** → **Workers & Pages** → **Create** → aba **Pages** → **Connect to Git**.
3. Selecione o repositório do projeto e configure:
   - **Framework preset**: `Vite` (ou `None`)
   - **Build command**: `npm run build:cloudflare`
   - **Build output directory**: `dist`
   - **Environment variables**: *(nenhuma obrigatória)*
   - *(Opcional)* Se quiser fixar a versão do Node: `NODE_VERSION = 20`
4. Clique em **Save and Deploy**. Em poucos segundos seu jogo estará publicado em `https://natal-luz-de-penedo.pages.dev` (ou domínio customizado).

---

## Opção 2 — Publicação direta pelo terminal (Wrangler CLI)

1. Instale as dependências e gere o build estático:
   ```bash
   npm install
   npm run build:cloudflare
   ```
2. Autentique-se no Cloudflare (uma única vez):
   ```bash
   npx wrangler login
   ```
3. Publique a pasta `dist/` no Cloudflare Pages:
   ```bash
   npx wrangler pages deploy dist --project-name=natal-luz-de-penedo
   ```

---

## Verificação pós-deploy

Após publicar, valide:
1. A tela inicial **Natal Luz de Penedo** abre com o cenário da Serra da Mantiqueira em **Dia na Serra**.
2. É possível construir casinhas de Porvoo, **Túnel de Luzes** sobre a Rua das Velas e **Neve Artificial**.
3. Ao clicar em **Iniciar Desfile Noturno**, o céu muda para noite, os holofotes e luzes acendem e o cortejo do Papai Noel percorre as ruas.
4. O progresso permanece salvo ao recarregar a página.
