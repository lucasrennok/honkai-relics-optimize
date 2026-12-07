# Honkai Relics ✦

Site de fã para **Honkai: Star Rail** que ajuda a montar e avaliar relíquias:

- **Personagens**: todos os personagens do jogo (dados atualizados automaticamente), com sets de Caverna e Ornamentos recomendados (BiS + alternativas), atributos principais por peça, prioridade de substatus, cone de luz e equipe sugeridos e **metas de end game** (VEL, Chance/Dano CRIT, Efeito de Quebra…). Links para Prydwen, Mobalytics, Fandom, HoYoLAB e Fribbels Optimizer.
- **Analisar relíquia**: escolha set, peça, atributo principal e substatus para ver o ranking de personagens que mais aproveitam a relíquia e se ela é **Generalista**, **Versátil**, **Específica** ou **Fraca**.
- **Meus personagens**: importe a vitrine do perfil pela **UID** (Mihomo API) ou cadastre à mão. Compare atributos com as metas e veja a nota de cada relíquia. Tudo fica salvo no **localStorage** do navegador, com backup em JSON.
- **Builds sempre atualizadas**: vêm do [Fribbels HSR Optimizer](https://github.com/fribbels/hsr-optimizer) (MIT), sincronizadas todo dia pelo GitHub Actions, com pesos ao vivo do [StarRailScore](https://github.com/Mar-7th/StarRailScore). Builds conferidas manualmente no [Prydwen.gg](https://www.prydwen.gg/star-rail/characters) têm prioridade. Qualquer recomendação pode ser editada e fica salva no navegador.
- **Português e inglês**: o idioma é escolhido pela região do visitante (IP) e pode ser trocado no botão PT/EN do topo.

## De onde vêm as builds

O site combina várias fontes, da mais confiável para a mais básica; se uma não cobre o personagem, a próxima assume:

1. **Editada pelo usuário** (localStorage).
2. **Conferidas no [Prydwen.gg](https://www.prydwen.gg/star-rail/characters)** → entradas de `shared/recommendations.json` com `"ref": "prydwen"`. Têm prioridade sobre o Fribbels em tudo que definirem.
3. **Uso no endgame: [MocStats](https://github.com/LvlUrArti/MocStats)** (por LvlUrArti, licença MIT) → `shared/mocstats.json`: sets, ornamentos, cone de luz e atributos principais mais usados por quem limpou Memória do Caos, Ficção Pura e Sombra Apocalíptica na fase mais recente, com a % de uso, e as metas de end game pela média desses jogadores. Personagens com menos de 30 jogadores na amostra ficam com a próxima fonte. O workflow roda `scripts/sync-mocstats.mjs` todo dia.
4. **Fribbels HSR Optimizer** → `shared/builds.json`: sets, atributos principais, pesos, cone de luz e equipe. O workflow roda `scripts/sync-builds.mjs` todo dia. Com o backend Nest configurado, o site busca ao vivo em `/api/builds`.
5. **StarRailScore** (ao vivo, direto do navegador): pesos e atributos principais para personagens novos.
6. **Manuais** → demais entradas de `shared/recommendations.json`: sets de suportes antigos, metas de end game e observações em PT/EN.
7. **Estimativa genérica** pelo Caminho.

### Por que o Prydwen não é automático

Os [termos de uso do Prydwen](https://www.prydwen.gg/terms) proíbem extrair dados do site em massa (scraping/crawling) e ele não tem API pública. Por isso as builds dele entram à mão, personagem por personagem:

1. Abra a build do personagem no Prydwen (o botão "Prydwen" na página do personagem leva direto).
2. No site, clique em **Editar recomendação**, ajuste sets, atributos e metas, e use **Copiar JSON para o projeto**.
3. Cole a entrada em `shared/recommendations.json` (ela já vem com `"ref": "prydwen"`) e faça o commit.

### Atualizando manualmente

```bash
npm run sync:usage           # uso no endgame (MocStats, Hugging Face)
npm run sync:builds          # usa a API do GitHub
node scripts/sync-builds.mjs --local ../hsr-optimizer   # a partir de um clone local
```

## Idioma

`frontend/src/lib/i18n.ts` tem todas as traduções. Visitantes de países lusófonos (`PT_COUNTRIES`, detectado pelo IP via geojs.io) veem o site em português; os demais, em inglês. A escolha manual no botão PT/EN fica salva no navegador.

## Estrutura

```
honkairelics/
├── frontend/   React + Vite + TypeScript (SPA, HashRouter) → GitHub Pages
├── backend/    NestJS (opcional): proxy da UID e dos dados do jogo, com cache
├── shared/     recommendations.json (builds curadas, usadas pelo front e pelo back)
└── .github/workflows/deploy.yml   deploy automático no GitHub Pages
```

## Rodando localmente

```bash
npm install
npm run dev:web     # http://localhost:5173
npm run dev:api     # http://localhost:3000/api/health (opcional)
```

Para o front usar o backend, abra **Configurações** no site e coloque `http://localhost:3000`.

### Endpoints do backend

| Rota | O que faz |
| --- | --- |
| `GET /api/health` | status |
| `GET /api/game-data?lang=pt` | personagens e sets (StarRailRes), cache de 6h |
| `GET /api/profile/:uid` | vitrine do jogador via Mihomo, cache de 5 min |
| `GET /api/builds` | builds do Fribbels, ressincronizadas a cada 12h (`BUILDS_SYNC=off` desliga) |
| `GET /api/recommendations[/:charId]` | builds curadas de `shared/recommendations.json` |

## Publicando no GitHub Pages

1. Suba o repositório para o GitHub (branch `main`).
2. A cada push na `main` (e todo dia, para puxar builds novas), o workflow gera `frontend/dist` e publica na branch `gh-pages`.
3. Depois do primeiro deploy, em **Settings → Pages**, escolha **Deploy from a branch → `gh-pages` / `(root)`**.

O GitHub Pages só hospeda arquivos estáticos, então o **backend Nest não roda lá**. O site funciona sem ele: os dados do jogo vêm direto do GitHub (StarRailRes) e a UID é consultada direto na Mihomo API. Se o navegador bloquear a UID por CORS, hospede o backend (Render, Railway, Fly.io…) e defina a variável de repositório `API_URL` (Settings → Variables) ou configure a URL na página de Configurações.

## Como a nota funciona

- **Substatus**: soma de `peso do personagem × (valor / rolagem máxima 5★)`, comparada com uma relíquia +15 perfeita (4 melhores substatus e as 5 melhorias no melhor deles). Substatus fixos (PV/ATQ/DEF) valem 40% do percentual.
- **Nota final** = substatus × acerto do atributo principal × acerto do set.
- Notas: **S** ≥ 80 · **A** ≥ 65 · **B** ≥ 50 · **C** ≥ 35 · **D** abaixo.

## Builds curadas

As builds principais se atualizam sozinhas. Para metas de end game, observações ou suportes sem sets no Fribbels, edite `shared/recommendations.json`.

Quando a simulação do Fribbels não reflete o uso real do personagem (ex.: Pearl, que ele simula só como healer), adicione `"prefer": ["relics"]` (ou `"ornaments"`) na entrada curada: esses campos passam a ter prioridade sobre o Fribbels (entradas com `"ref": "prydwen"` já fazem isso em todos os campos).

Cada personagem é indexado pelo ID do jogo (ex.: `1102` = Seele):

```json
"1102": {
  "role": "dps",
  "relics": [["108"]],            // [id] = 4 peças, [id, id] = 2+2
  "ornaments": ["309", "314"],
  "main": { "body": ["CriticalChanceBase"], "feet": ["AttackAddedRatio", "SpeedDelta"], "sphere": ["QuantumAddedRatio"], "rope": ["AttackAddedRatio"] },
  "subs": { "CriticalChanceBase": 1, "CriticalDamageBase": 1, "AttackAddedRatio": 0.75, "SpeedDelta": 0.5 },
  "targets": { "spd": 134, "crit_rate": 70, "crit_dmg": 150 },
  "notes": { "pt": "Observação em português", "en": "Note in English" }
}
```

IDs de personagens e sets: [StarRailRes](https://github.com/Mar-7th/StarRailRes/tree/master/index_new/en).

---
Projeto de fã, sem afiliação com a HoYoverse. Imagens e dados do jogo © HoYoverse.
