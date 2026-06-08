# 🤖 Minecraft Dragon Bot

Bot autônomo para **Minecraft Java Edition** capaz de jogar Survival do zero até **derrotar o Ender Dragon** sem intervenção humana.

---

## 📋 Requisitos

- Node.js **v18+**
- Minecraft Java Edition (servidor rodando)
- Versão padrão suportada: **1.20.1**

---

## ⚡ Instalação e uso

```bash
# Instalar dependências
npm install

# Iniciar o bot
node index.js
```

---

## ⚙️ Configuração

Edite `config.js` ou use variáveis de ambiente:

| Variável        | Padrão       | Descrição                         |
|-----------------|--------------|-----------------------------------|
| `MC_HOST`       | `localhost`  | Endereço do servidor              |
| `MC_PORT`       | `25565`      | Porta do servidor                 |
| `MC_USERNAME`   | `DragonBot`  | Nome do bot                       |
| `MC_VERSION`    | `1.20.1`     | Versão do Minecraft                |
| `MC_AUTH`       | `offline`    | `offline` ou `microsoft`         |

Exemplo com variáveis de ambiente:
```bash
MC_HOST=meuservidor.com MC_PORT=25565 MC_USERNAME=MeuBot node index.js
```

---

## 💬 Comandos (via chat no jogo)

| Comando       | Descrição                                       |
|---------------|-------------------------------------------------|
| `start`       | Inicia a jornada rumo ao Ender Dragon           |
| `stop`        | Para a jornada                                  |
| `status`      | Vida, fome, posição, objetivo atual             |
| `objetivo`    | Mostra o objetivo e etapa atual                 |
| `aprendizado` | Estatísticas de aprendizado e estratégias       |
| `voltar`      | Retorna ao spawn                                |
| `ajuda`       | Lista todos os comandos                         |

---

## 🧠 Sistemas implementados

### Goal-Oriented AI
- Consulta o `dragon_guide.txt` para identificar a próxima etapa
- Compara inventário e progresso com requisitos de cada etapa
- Executa automaticamente o objetivo mais urgente pendente
- Se o guia não resolver, explora e coleta oportunisticamente

### Guia de Progressão (`dragon_guide.txt`)
50 etapas detalhadas desde conseguir madeira até derrotar o Ender Dragon. O bot:
1. Lê o guia
2. Compara com estado atual
3. Ignora etapas concluídas
4. Executa a próxima pendente

### Memória Persistente (`memory/`)
```
memory/
  experiences.json  — histórico de ações
  mistakes.json     — erros cometidos
  strategies.json   — pontuação de estratégias
  knowledge.json    — conhecimento geral
  worldData.json    — dados do mundo (posições, flags)
  deaths.json       — registro de mortes
  progress.json     — progresso nas etapas do guia
```

### Sistema de Aprendizado
- Cada estratégia tem pontuação de sucessos/falhas
- O bot prefere estratégias com melhor histórico
- Aprende a evitar situações que causaram mortes

### Recuperação após Morte
- Salva coordenadas e dimensão ao morrer
- Ao respawnar, retorna ao local e recupera itens
- Funciona no Overworld, Nether e End
- Reconstrói portais se necessário

### Reconexão Automática
- Reconecta automaticamente se desconectado
- Restaura estado e retoma de onde parou

---

## 📁 Estrutura do projeto

```
minecraft-dragon-bot/
├── index.js                    ← Entrada principal
├── config.js                   ← Configurações
├── dragon_guide.txt            ← Guia de progressão (50 etapas)
├── package.json
├── README.md
├── memory/                     ← Memória persistente (criada ao rodar)
├── logs/                       ← Logs por dia (criado ao rodar)
└── src/
    ├── ai/
    ├── goals/
    │   └── GoalManager.js      ← IA principal (Goal-Oriented)
    ├── inventory/
    │   └── InventoryManager.js
    ├── crafting/
    │   └── CraftingManager.js
    ├── building/
    │   └── BuildingManager.js  ← Abrigo, portal Nether, fornalha
    ├── exploration/
    │   └── ExplorationManager.js
    ├── combat/
    │   └── CombatManager.js    ← Combate, auto-comer, guarda passiva
    ├── nether/
    │   └── NetherManager.js
    ├── end/
    │   └── EndManager.js       ← Stronghold, End Portal, Dragon
    ├── recovery/
    │   └── RecoveryManager.js
    ├── learning/
    │   └── LearningSystem.js
    └── persistence/
        ├── Memory.js           ← Memória persistente
        ├── Logger.js           ← Logs categorizados
        └── GuideReader.js      ← Leitor do dragon_guide.txt
```

---

## 🗺️ Progressão completa

| Fase | Etapas |
|------|--------|
| 1. Sobrevivência inicial | Madeira → Bancada → Ferramentas de pedra |
| 2. Recursos básicos      | Carvão → Tochas → Abrigo → Comida → Fornalha |
| 3. Ferro                 | Mineração → Ferramentas de ferro → Armadura |
| 4. Diamante              | Exploração profunda → Diamantes → Armadura |
| 5. Portal do Nether      | Obsidiana → Portal → Acender |
| 6. Nether                | Explorar → Fortress → Blazes → Blaze Rods |
| 7. Ender Pearls          | Caçar Endermen → Eyes of Ender |
| 8. Stronghold            | Rastrear → Encontrar → End Portal |
| 9. The End               | Destruir End Crystals → **Derrotar Ender Dragon** 🐉 |

---

## 📊 Logs

Categorias de log no terminal e em `logs/`:
- `[INFO]` — informação geral
- `[SURVIVAL]` — sobrevivência, comida
- `[MINING]` — mineração
- `[CRAFT]` — crafting
- `[COMBAT]` — combate
- `[EXPLORATION]` — exploração e movimento
- `[NETHER]` — dimensão Nether
- `[END]` — dimensão End
- `[RECOVERY]` — recuperação após morte
- `[LEARNING]` — aprendizado de IA
- `[ERROR]` — erros

---

## 🛠️ Dicas

- Use um servidor Survival padrão (sem mods especiais)
- Dê OP ao bot para que ele possa executar sem interferência: `op DragonBot`
- O bot aguarda o comando `start` no chat antes de fazer qualquer coisa
- Para reiniciar a progressão, delete a pasta `memory/`

---

## 📦 Dependências

| Pacote                  | Uso                              |
|-------------------------|----------------------------------|
| `mineflayer`            | Framework principal do bot       |
| `mineflayer-pathfinder` | Navegação e pathfinding A*       |
| `mineflayer-pvp`        | Sistema de combate               |
| `mineflayer-collectblock`| Coleta eficiente de blocos      |
| `mineflayer-tool`       | Equipar ferramentas certas       |
| `minecraft-data`        | Dados de itens/blocos            |
| `vec3`                  | Vetores 3D                       |
| `better-sqlite3`        | Banco de dados (opcional)        |
