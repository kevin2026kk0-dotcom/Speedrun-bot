module.exports = {
  // ─── Servidor ───────────────────────────────────────────────
  host: process.env.MC_HOST || 'localhost',
  port: parseInt(process.env.MC_PORT) || 25565,
  username: process.env.MC_USERNAME || 'DragonBot',
  version: process.env.MC_VERSION || '1.20.1',
  auth: process.env.MC_AUTH || 'offline', // 'microsoft' para conta premium

  // ─── Reconexão ──────────────────────────────────────────────
  reconnectDelay: 5000,
  maxReconnects: -1, // -1 = infinito

  // ─── Combate ────────────────────────────────────────────────
  attackRange: 3.5,
  fleeHealthThreshold: 6,   // corações
  fleeHungerThreshold: 4,

  // ─── Mineração ──────────────────────────────────────────────
  miningRadius: 32,
  mineSafeY: 5,

  // ─── Inventário ─────────────────────────────────────────────
  keepSlotsFree: 5,

  // ─── Logs ───────────────────────────────────────────────────
  logToFile: true,
  logDir: './logs',

  // ─── Memória ────────────────────────────────────────────────
  memoryDir: './memory',
  saveInterval: 30000, // ms

  // ─── Pathfinder ─────────────────────────────────────────────
  movementTimeout: 30000,
  maxPathRetries: 3,
};
