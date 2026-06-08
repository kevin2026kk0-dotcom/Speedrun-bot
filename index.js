const mineflayer      = require('mineflayer');
const { pathfinder, Movements, goals } = require('mineflayer-pathfinder');
const pvpPlugin       = require('mineflayer-pvp').plugin;
const collectPlugin   = require('mineflayer-collectblock').plugin;
const toolPlugin      = require('mineflayer-tool').plugin;

const config          = require('./config');
const log             = require('./src/persistence/Logger');
const memory          = require('./src/persistence/Memory');

const InventoryManager  = require('./src/inventory/InventoryManager');
const CraftingManager   = require('./src/crafting/CraftingManager');
const ExplorationManager= require('./src/exploration/ExplorationManager');
const BuildingManager   = require('./src/building/BuildingManager');
const CombatManager     = require('./src/combat/CombatManager');
const NetherManager     = require('./src/nether/NetherManager');
const EndManager        = require('./src/end/EndManager');
const RecoveryManager   = require('./src/recovery/RecoveryManager');
const LearningSystem    = require('./src/learning/LearningSystem');
const GoalManager       = require('./src/goals/GoalManager');

// ────────────────────────────────────────────────────────────────
let bot;
let goalManager;
let reconnectCount = 0;

function createBot() {
  bot = mineflayer.createBot({
    host:     config.host,
    port:     config.port,
    username: config.username,
    version:  config.version,
    auth:     config.auth,
  });

  bot.loadPlugin(pathfinder);
  bot.loadPlugin(pvpPlugin);
  bot.loadPlugin(collectPlugin);
  bot.loadPlugin(toolPlugin);

  bot.once('spawn', onSpawn);
  bot.on('chat',   onChat);
  bot.on('error',  onError);
  bot.on('end',    onEnd);
  bot.on('kicked', (reason) => log.error('Kickado: ' + reason));
  bot.on('death',  () => log.recovery('Bot morreu'));
}

// ────────────────────────────────────────────────────────────────
function onSpawn() {
  reconnectCount = 0;
  log.info(`✅ Bot conectado como ${bot.username} em ${config.host}:${config.port}`);
  log.info('Aguardando comando "start" no chat...');

  // Inicializar módulos
  const inv      = new InventoryManager(bot);
  const crafter  = new CraftingManager(bot);
  const explorer = new ExplorationManager(bot, inv);
  const builder  = new BuildingManager(bot, inv, explorer);
  const combat   = new CombatManager(bot, inv);
  const nether   = new NetherManager(bot, inv, explorer, combat, builder, crafter);
  const end      = new EndManager(bot, inv, explorer, combat, builder);
  const recovery = new RecoveryManager(bot, inv, explorer, builder);
  const learning = new LearningSystem(bot);

  // Injetar bot e pvp no CombatManager
  combat.bot = bot;
  combat.setPvp(bot.pvp);

  recovery.attach();

  const managers = {
    bot, inv, crafter, explorer, builder,
    combat, nether, end, recovery, learning,
  };

  goalManager = new GoalManager(managers);

  // Auto-salvar memória
  setInterval(() => memory.saveAll(), config.saveInterval);

  // Equipar melhor armadura ao spawnar
  setTimeout(() => inv.equipBestArmor().catch(() => {}), 2000);
}

// ────────────────────────────────────────────────────────────────
function onChat(username, message) {
  if (username === bot.username) return;
  const cmd = message.trim().toLowerCase();

  switch (cmd) {
    case 'start':
      if (!goalManager) { bot.chat('Não pronto ainda'); return; }
      if (goalManager.running) { bot.chat('Já em execução!'); return; }
      bot.chat('🚀 Iniciando jornada rumo ao Ender Dragon!');
      goalManager.start().catch(e => log.error('Erro na jornada: ' + e.message));
      break;

    case 'stop':
      if (goalManager) goalManager.stop();
      bot.chat('⏹ Jornada interrompida');
      break;

    case 'status': {
      if (!goalManager) { bot.chat('Não iniciado'); return; }
      const s = goalManager.status();
      bot.chat(`❤ ${s.health} | 🍗 ${s.food} | 📍 ${s.pos}`);
      bot.chat(`🎯 ${s.goal} | 🌍 ${s.dimension}`);
      const items = Object.entries(s.inventory).slice(0, 5).map(([k,v])=>`${k}:${v}`).join(', ');
      bot.chat(`🎒 ${items || 'vazio'}`);
      break;
    }

    case 'objetivo':
      if (!goalManager) { bot.chat('Não iniciado'); return; }
      bot.chat(`🎯 Objetivo atual: ${goalManager.currentGoal || 'nenhum'} (etapa ${goalManager.currentStepId || '-'})`);
      break;

    case 'aprendizado': {
      const stats = memory.learningStats();
      bot.chat(`📚 Mortes: ${stats.deaths} | Estratégias: ${stats.totalStrategies}`);
      if (stats.best.length) {
        bot.chat(`✓ Melhor: ${stats.best[0][0]} (${stats.best[0][1].pontuacao})`);
      }
      break;
    }

    case 'voltar':
      if (goalManager) {
        goalManager.pause();
        goalManager.m.explorer.returnToSpawn()
          .then(() => { bot.chat('Voltei ao spawn'); goalManager.resume(); });
      }
      break;

    case 'ajuda':
      bot.chat('Comandos: start | stop | status | objetivo | aprendizado | voltar | ajuda');
      break;
  }
}

// ────────────────────────────────────────────────────────────────
function onError(err) {
  log.error('Erro de bot: ' + err.message);
}

function onEnd(reason) {
  log.info(`Desconectado: ${reason}`);
  if (goalManager) goalManager.stop();

  if (config.maxReconnects < 0 || reconnectCount < config.maxReconnects) {
    reconnectCount++;
    log.info(`Reconectando em ${config.reconnectDelay}ms (tentativa ${reconnectCount})...`);
    setTimeout(createBot, config.reconnectDelay);
  } else {
    log.info('Máximo de reconexões atingido');
  }
}

// ────────────────────────────────────────────────────────────────
// Graceful shutdown
process.on('SIGINT', () => {
  log.info('Encerrando bot...');
  memory.saveAll();
  if (bot) bot.quit('Encerrando');
  process.exit(0);
});

process.on('uncaughtException', (err) => {
  log.error('Exceção não capturada: ' + err.message);
  log.error(err.stack);
});

process.on('unhandledRejection', (reason) => {
  log.error('Promise rejeitada: ' + reason);
});

// ────────────────────────────────────────────────────────────────
log.info('🤖 Minecraft Dragon Bot iniciando...');
log.info(`Servidor: ${config.host}:${config.port} | Usuário: ${config.username}`);
createBot();
