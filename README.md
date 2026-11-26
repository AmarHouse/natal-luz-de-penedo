# Natal Luz de Penedo — Crie seu Festival de Natal

Jogo 3D isométrico de construção e decoração natalina inspirado em **Penedo (Itatiaia, RJ)**, a colônia finlandesa na **Serra da Mantiqueira** cercada pela **Mata Atlântica** e pelo **Rio das Pedras**.

---

## Visão Geral do Jogo

Você administra e decora o festival **Natal Luz de Penedo**:

- **Construção diurna na Serra**: O jogo começa durante o **Dia na Serra**, com céu claro da Mantiqueira, mata atlântica vibrante, araucárias nativas e águas cristalinas do Rio das Pedras.
- **Noite automática no Desfile do Papai Noel**: Ao clicar em **Iniciar Desfile Noturno**, a noite estrelada cai sobre Penedo, os vaga-lumes acendem, holofotes cruzam o céu e **toda a cidade iluminada** vira um espetáculo de luzes, fogos de artifício e música natalina. Ao final do desfile, um novo dia amanhece para você expandir ainda mais a vila. (Há também um botão **Prévia Noite** para inspecionar suas luzes durante o planejamento.)
- **Quanto mais bonita a vila, maior a renda**: Cada construção e decoração soma **Beleza Natalina**, atrai mais visitantes e aumenta o **Multiplicador de Renda (`×1.0` até `×3.8`)**, gerando mais verba (`R$`) para evoluir o festival.
- **Salvamento automático**: O progresso é salvo automaticamente no navegador (`localStorage`).
- **PWA instalável**: O jogo pode ser instalado como aplicativo (desktop e celular) e continua funcionando offline graças ao service worker (`public/sw.js`).

---

## Catálogo de Construções e Decorações

### 1. Vila & Comércio
| Item | Custo | Efeito Principal |
| --- | --- | --- |
| **Casa do Papai Noel** | Marco inicial (única) | Coração da Pequena Finlândia; grande atrativo turístico e renda. |
| **Casinha de Porvoo** | R$ 160 | Casas finlandesas coloridas (vermelho Falu, ocre, azul nórdico, menta, coral e creme). |
| **Chocolateria** | R$ 280 | Chocolates artesanais de Penedo com alta renda turística. |
| **Pousada da Serra** | R$ 360 | Chalé alpino-finlandês junto à Mata Atlântica; grande capacidade de visitantes. |
| **Coreto Finlandês** | R$ 420 | Palco octogonal festivo que valoriza construções vizinhas. |
| **Oficina do Noel** | R$ 480 | Oficina dos duendes *Tonttu* com presentes e iluminação festiva. |

### 2. Luzes & Neve (Decorações)
| Item | Custo | Destaque |
| --- | --- | --- |
| **Túnel de Luzes** | R$ 150 | Pode ser colocado **diretamente sobre a Rua de Pedra** (alinha-se automaticamente com a direção da rua!). Forma túneis contínuos para o Desfile passar por dentro. |
| **Neve Artificial** | R$ 210 | O usuário escolhe onde instalar pontos de neve caindo em 3D! Cria flocos animados, deixa os pisos vizinhos nevados e dá **+20% de sinergia** às construções ao redor. |
| **Árvore de Natal** | R$ 180 | Pinheiro gigante com ornamentos piscantes, presentes e estrela giratória. |
| **Arco Iluminado** | R$ 110 | Portal natalino que pode ser instalado sobre a rua ou em praças. |
| **Fonte de Luzes** | R$ 290 | Cascata iluminada dourada e azul com gotículas animadas. |
| **Estrela Gigante** | R$ 240 | Escultura monumental luminosa para praças centrais. |
| **Boneco de Neve** | R$ 135 | Boneco iluminado com cachecol vermelho e lanterna. |
| **Trenó & Renas** | R$ 260 | Escultura luminosa para fotos dos visitantes. |
| **Poste Guirlanda** | R$ 75 | Luminária colonial com laço vermelho e brilho dourado. |
| **Jardim Mantiqueira** | R$ 110 | Araucária nativa e bromélias iluminadas da Mata Atlântica. |

### 3. Sistema de Aprimoramento (Nível 1 → Nível 2 → Nível 3)
- Clique em qualquer construção, decoração ou **rua com Túnel/Arco** para abrir o painel de inspeção.
- **Nível 1 (Tradicional)**: Estrutura base com janelas iluminadas à noite.
- **Nível 2 (Iluminação Festiva)**: Adiciona cordões de luzes piscantes nos beirais, guirlandas e detalhes extras (`+65%` Beleza e `+60%` Renda).
- **Nível 3 (Espetáculo Natal Luz)**: Adiciona estrela luminosa giratória no topo e iluminação máxima (`+155%` Beleza e `+145%` Renda).

### 4. Sinergias de Vizinhança
- Construções próximas a decorações ganham até **+75% de Beleza e Renda**.
- Proximidade ao **Rio das Pedras**: **+15%**.
- Proximidade a **Neve Artificial**: **+20%**.
- Acesso à **Rua de Pedra**: **+10%**.
- **Túneis de Luzes** encadeados na mesma rua ganham **+20% a +40% de bônus em sequência**.

---

## O Show do Desfile do Papai Noel

- O trajeto segue automaticamente a rede conectada de **Ruas de Pedra** (incluindo pontes construídas sobre o **Rio das Pedras**) passando em frente à **Casa do Papai Noel**.
- O cortejo conta com **5 unidades animadas**:
  1. **Batedor Estrela Guia**
  2. **Trenó Real do Papai Noel com 4 Renas** (nariz iluminado do Rudolph e Papai Noel acenando)
  3. **Fanfarra dos Duendes Tonttu**
  4. **Carro Alegórico de Porvoo & Chocolate de Penedo**
  5. **Carro da Árvore Cristalina**
- Ao iniciar o show, a noite cai automaticamente, o painel recolhe para privilegiar a vista da vila, a música natalina toca continuamente, holofotes varrem o céu, fogos explodem e a câmera pode seguir o cortejo com o botão **Seguir Show** até o Papai Noel percorrer 100% das ruas conectadas.

---

## Arquitetura do Projeto

```
├── App.tsx                                 # Estado principal, ciclo econômico, upgrades e controle do Desfile
├── constants.tsx                           # Catálogo de Penedo, paleta Porvoo, níveis e metas do festival
├── types.ts                                # Tipagem TypeScript do grid, construções e estatísticas
├── utils/
│   ├── festivalLogic.ts                    # Mapa inicial de Penedo, cálculo de sinergias e rota CatmullRom do desfile
│   └── sound.ts                            # Síntese de áudio via Web Audio API (sem arquivos externos)
├── components/
│   ├── StartScreen.tsx                     # Tela inicial editorial com continuar/novo festival
│   ├── UIOverlay.tsx                       # HUD compacto, metas, botão do desfile e dock recolhível
│   ├── IsoMap.tsx                          # Cena Three.js / React Three Fiber, iluminação Dia/Noite e câmera
│   └── scene/
│       ├── MantiqueiraEnvironment.tsx      # Serra da Mantiqueira, Mata Atlântica (InstancedMesh), estrelas, vaga-lumes e holofotes
│       ├── PenedoModels.tsx                # Modelos 3D compostos (Porvoo, Santa House, Túneis de Luz, Neve Artificial, etc.)
│       └── ParadeSystem.tsx                # Cortejo de 5 unidades do Papai Noel, fogos e visitantes animados
├── public/
│   ├── _headers                            # Cabeçalhos HTTP de segurança e cache para Cloudflare Pages
│   ├── _redirects                          # Fallback SPA (/* /index.html 200) para Cloudflare Pages
│   ├── manifest.webmanifest                # Manifest PWA (ícones, cores, display standalone)
│   ├── sw.js                               # Service worker: cache offline e atualização
│   ├── og-cover.jpg                        # Imagem Open Graph (1200x630) para redes sociais
│   ├── favicon.ico                         # Favicon do Papai Noel
│   └── icons/                              # Ícones PWA (192/512), apple-touch-icon e favicons PNG
├── wrangler.toml                           # Configuração pronta para deploy com Wrangler / Cloudflare Pages
└── DEPLOY_CLOUDFLARE.md                    # Guia passo a passo para publicar no Cloudflare
```

---

## Execução Local

```bash
npm install
npm run dev
```

Para gerar o build estático otimizado para publicação na web:

```bash
npm run build:cloudflare
```

Consulte [`DEPLOY_CLOUDFLARE.md`](./DEPLOY_CLOUDFLARE.md) para instruções detalhadas de publicação no Cloudflare Pages.
