# Natal Luz de Penedo — Crie seu Festival de Natal

Jogo 3D isométrico de construção e decoração natalina inspirado em **Penedo (Itatiaia, RJ)**, a colônia finlandesa na **Serra da Mantiqueira** cercada pela **Mata Atlântica** e pelo **Rio das Pedras**.

---

## Visão Geral do Jogo

Você administra e decora o festival **Natal Luz de Penedo**:

- **Separação Montagem vs Showtime Mágico**:
  - **Oficina & Montagem (Dia na Serra)**: Ambiente diurno limpo e leve na Mantiqueira para planejar ruas, pontes sobre o Rio das Pedras, Lojinhas, Túneis de Luzes e pontos de neve sem distrações.
  - **Showtime Mágico (Prévia ou Criar Vídeo Show)**: Na hora do show e da gravação, a noite estrelada cai sobre Penedo com **neve caindo por todo o vale**, partículas mágicas flutuantes, **halos luminosos aditivos** nos túneis, árvores, estrelas e lanternas do trenó, **6 holofotes coloridos no céu**, fogos de artifício multicamadas e trilha natalina com guizos e áudio comprimido sem distorção. Ao final do desfile, um novo dia amanhece para expandir ainda mais a vila. (Há também um botão **Prévia Noite** para inspecionar as luzes durante o planejamento.)
- **Quanto mais bonita a vila, maior a renda**: Cada construção e decoração soma **Beleza Natalina**, atrai mais visitantes e aumenta o **Multiplicador de Renda (`×1.0` até `×3.8`)**, gerando mais verba (`R$`) para evoluir o festival.
- **Salvamento automático**: O progresso é salvo automaticamente no navegador (`localStorage`).

---

## Catálogo de Construções e Decorações

### 1. Vila & Comércio
| Item | Custo | Efeito Principal |
| --- | --- | --- |
| **Casa do Papai Noel** | Marco inicial (única) | Grande chalé real de Penedo com terraço, chaminé, letreiro dourado e upgrade Nível 1 → 3. |
| **Lojinha** | R$ 160 | Lojinhas coloridas estilo finlandês de Porvoo (vermelho Falu, ocre, azul nórdico, menta, coral e creme). |
| **Chocolateria** | R$ 280 | Chocolates artesanais de Penedo com alta renda turística. |
| **Pousada da Serra** | R$ 360 | Chalé alpino-finlandês junto à Mata Atlântica; grande capacidade de visitantes. |
| **Coreto Finlandês** | R$ 420 | Palco octogonal festivo que valoriza construções vizinhas. |
| **Oficina do Noel** | R$ 480 | Oficina dos duendes *Tonttu* com presentes e iluminação festiva. |

### 2. Luzes & Neve (Decorações)
| Item | Custo | Destaque |
| --- | --- | --- |
| **Túnel de Luzes** | R$ 150 | Pode ser colocado **diretamente sobre a Rua das Velas** (alinha-se automaticamente com a direção da rua!). Forma túneis contínuos para o Desfile passar por dentro. |
| **Neve Artificial** | R$ 210 | O usuário escolhe onde instalar pontos de neve caindo em 3D! Cria flocos animados, deixa os pisos vizinhos nevados e dá **+20% de sinergia** às construções ao redor. |
| **Árvore de Natal** | R$ 180 | Pinheiro gigante com ornamentos piscantes, presentes e estrela giratória. |
| **Arco Iluminado** | R$ 110 | Portal natalino que pode ser instalado sobre a rua ou em praças. |
| **Fonte de Luzes** | R$ 290 | Cascata iluminada dourada e azul com gotículas animadas. |
| **Estrela Gigante** | R$ 240 | Escultura monumental luminosa para praças centrais. |
| **Boneco de Neve** | R$ 135 | Boneco iluminado com cachecol vermelho e lanterna. |
| **Trenó & Renas** | R$ 260 | Escultura luminosa para fotos dos visitantes. |
| **Poste Guirlanda** | R$ 75 | Luminária colonial com laço vermelho e brilho dourado. |
| **Jardim Mantiqueira** | R$ 110 | Araucária nativa e bromélias iluminadas da Mata Atlântica. |

### 3. Construção Direta no Brilho Máximo e Conclusão
- Todas as construções, **Lojinhas**, decorações e **Túneis de Luzes** já entram na vila com **iluminação festiva completa** (cordões de luzes, guirlandas e estrelas natalinas), sem necessidade de evoluir peças manualmente.
- Os **Túneis de Luzes** formam arcos altos e abertos sobre a rua para que **Papai Noel e toda a comitiva fiquem 100% visíveis** mesmo por dentro do túnel.
- As **Metas do Festival** guiam a montagem de um grande cenário até a **Estreia do Vídeo Oficial**, exibindo o troféu final após gerar seu filme.

### 4. Sinergias de Vizinhança
- Construções próximas a decorações ganham até **+75% de Beleza e Renda**.
- Proximidade ao **Rio das Pedras**: **+15%**.
- Proximidade a **Neve Artificial**: **+20%**.
- Acesso à **Rua das Velas**: **+10%**.
- **Túneis de Luzes** encadeados na mesma rua ganham **+20% a +40% de bônus em sequência**.

---

## O Show do Desfile do Papai Noel & Estúdio de Vídeo Full HD (9:16 e 16:9)

- O trajeto segue automaticamente a rede conectada de **Ruas das Velas** (incluindo pontes construídas sobre o **Rio das Pedras**) passando em frente à **Casa do Papai Noel**.
- O cortejo conta com **4 unidades animadas** lideradas diretamente pelo Papai Noel e **vibração localizada do público** (os visitantes próximos pulam, torcem e lançam faíscas festivas quando o Papai Noel passa):
  1. **Trenó Real Esculpido do Papai Noel com 6 Renas Galopantes** (Papai Noel com rosto expressivo, óculos dourados, barba volumosa, rédeas douradas, Rudolph à frente e rastro de poeira estelar)
  2. **Fanfarra Real dos 6 Duendes Tonttu** (trompetes dourados, tambores e bastões luminosos)
  3. **Carro Alegórico Lojinha de Porvoo & Chocolate Quente de Penedo**
  4. **Carro Monumental Árvore Cristalina de 3 Camadas**
- Ao clicar em **Gravar Vídeo**, você escolhe a duração (**15s, 30s, 45s ou 60s**), o formato (**9:16 Stories/Reels** ou **16:9 Paisagem**) e alterna ao vivo entre 5 câmeras (**Diretor Auto**, **Na Rua & Túneis** por dentro dos arcos, **Trenó do Noel**, **Drone na Serra** ou **Ângulo Livre**), em **HD 720p fluido (30 fps)**:
  - **Abertura**: Capa oficial do jogo com a frase *"Veja o Festival de Natal de Penedo que eu criei"* e pontuação da vila.
  - **Desfile ao Vivo**: Gravação da cena 3D em HD 720p com o trajeto adaptado à duração escolhida, música natalina e ovação do público sincronizadas no arquivo de vídeo.
  - **Encerramento**: Logo oficial do **PenedoTrip**, convite *"Crie o seu próprio Festival de Natal em Penedo"* e endereço **PenedoTrip.com.br**.

---

## Arquitetura do Projeto

```
├── App.tsx                                 # Estado principal, ciclo econômico, conclusão e Estúdio de Vídeo
├── constants.tsx                           # Catálogo de Penedo, paleta Porvoo, níveis e metas do festival
├── types.ts                                # Tipagem TypeScript do grid, construções, câmeras e telemetria
├── utils/
│   ├── festivalLogic.ts                    # Mapa inicial de Penedo, cálculo de sinergias e rota CatmullRom do desfile
│   ├── sound.ts                            # Síntese de áudio e captura MediaStream para o gravador de vídeo
│   └── videoRecorder.ts                    # Compositor Canvas 30s (capa + cena 3D + final PenedoTrip) e MediaRecorder
├── components/
│   ├── StartScreen.tsx                     # Tela inicial editorial com capa local e créditos (Criado por Pedro Luz)
│   ├── UIOverlay.tsx                       # HUD compacto responsivo, metas, botão Desfile/Gravar Vídeo e dock
│   ├── VideoStudioOverlay.tsx              # Controles do Estúdio 9:16 & 16:9, prévia/compartilhamento e modal de vitória
│   ├── IsoMap.tsx                          # Cena Three.js / R3F, câmeras cinematográficas e raycast preciso
│   └── scene/
│       ├── MantiqueiraEnvironment.tsx      # Serra da Mantiqueira, Mata Atlântica (InstancedMesh), estrelas, vaga-lumes e 6 holofotes
│       ├── PenedoModels.tsx                # Modelos 3D compostos (Lojinhas, Chalé do Papai Noel, Túneis de Luz, Neve, halos)
│       ├── ParadeSystem.tsx                # Cortejo de 4 unidades do Papai Noel, fogos multicamadas e visitantes reagindo
│       └── ShowtimeEffects.tsx             # Halos luminosos aditivos (zero pointLights extras), nevasca e partículas mágicas do Showtime
├── public/
│   ├── assets/                             # Capa e logo oficial do PenedoTrip hospedadas localmente (zero CORS)
│   ├── _headers                            # Cabeçalhos HTTP de segurança e cache para Cloudflare Pages
│   └── _redirects                          # Fallback SPA (/* /index.html 200) para Cloudflare Pages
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
