# Honkai Relics ✦

Site de fã para **Honkai: Star Rail** que ajuda a montar e avaliar relíquias:

- **Personagens**: todos os personagens do jogo (dados atualizados automaticamente), com sets de Caverna e Ornamentos recomendados (BiS + alternativas), atributos principais por peça, prioridade de substatus e **metas de end game** (VEL, Chance/Dano CRIT, Efeito de Quebra…). Links para Prydwen, Mobalytics, Fandom, HoYoLAB e Fribbels Optimizer.
- **Analisar relíquia**: escolha set, peça, atributo principal e substatus para ver o ranking de personagens que mais aproveitam a relíquia e se ela é **Generalista**, **Versátil**, **Específica** ou **Fraca**.
- **Meus personagens**: importe a vitrine do perfil pela **UID** (Mihomo API) ou cadastre à mão. Compare atributos com as metas e veja a nota de cada relíquia. Tudo fica salvo no **localStorage** do navegador, com backup em JSON.
- **Recomendações editáveis**: personagens sem build curada recebem uma estimativa pelo Caminho; qualquer recomendação pode ser editada e fica salva no navegador.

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
| `GET /api/recommendations[/:charId]` | builds curadas de `shared/recommendations.json` |

## Publicando no GitHub Pages

1. Suba o repositório para o GitHub (branch `main`).
2. A cada push na `main`, o workflow gera `frontend/dist` e publica na branch `gh-pages`.
3. Depois do primeiro deploy, em **Settings → Pages**, escolha **Deploy from a branch → `gh-pages` / `(root)`**.

O GitHub Pages só hospeda arquivos estáticos, então o **backend Nest não roda lá**. O site funciona sem ele: os dados do jogo vêm direto do GitHub (StarRailRes) e a UID é consultada direto na Mihomo API. Se o navegador bloquear a UID por CORS, hospede o backend (Render, Railway, Fly.io…) e defina a variável de repositório `API_URL` (Settings → Variables) ou configure a URL na página de Configurações.

## Como a nota funciona

- **Substatus**: soma de `peso do personagem × (valor / rolagem máxima 5★)`, comparada com uma relíquia +15 perfeita (4 melhores substatus e as 5 melhorias no melhor deles). Substatus fixos (PV/ATQ/DEF) valem 40% do percentual.
- **Nota final** = substatus × acerto do atributo principal × acerto do set.
- Notas: **S** ≥ 80 · **A** ≥ 65 · **B** ≥ 50 · **C** ≥ 35 · **D** abaixo.

## Atualizando as builds

Edite `shared/recommendations.json`. Cada personagem é indexado pelo ID do jogo (ex.: `1102` = Seele):

```json
"1102": {
  "role": "DPS",
  "relics": [["108"]],            // [id] = 4 peças, [id, id] = 2+2
  "ornaments": ["309", "314"],
  "main": { "body": ["CriticalChanceBase"], "feet": ["AttackAddedRatio", "SpeedDelta"], "sphere": ["QuantumAddedRatio"], "rope": ["AttackAddedRatio"] },
  "subs": { "CriticalChanceBase": 1, "CriticalDamageBase": 1, "AttackAddedRatio": 0.75, "SpeedDelta": 0.5 },
  "targets": { "spd": 134, "crit_rate": 70, "crit_dmg": 150 }
}
```

IDs de personagens e sets: [StarRailRes](https://github.com/Mar-7th/StarRailRes/tree/master/index_new/en).

---
Projeto de fã, sem afiliação com a HoYoverse. Imagens e dados do jogo © HoYoverse.
