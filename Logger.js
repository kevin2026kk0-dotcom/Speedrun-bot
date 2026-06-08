const fs   = require('fs');
const path = require('path');
const config = require('../../config');

const COLORS = {
  INFO:        '\x1b[37m',
  SURVIVAL:    '\x1b[32m',
  MINING:      '\x1b[33m',
  CRAFT:       '\x1b[36m',
  COMBAT:      '\x1b[31m',
  EXPLORATION: '\x1b[34m',
  NETHER:      '\x1b[35m',
  END:         '\x1b[95m',
  RECOVERY:    '\x1b[93m',
  LEARNING:    '\x1b[96m',
  ERROR:       '\x1b[91m',
  RESET:       '\x1b[0m',
};

let logStream = null;

function ensureLogDir() {
  if (!config.logToFile) return;
  const dir = path.resolve(config.logDir);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `bot-${new Date().toISOString().slice(0,10)}.log`);
  if (!logStream) logStream = fs.createWriteStream(file, { flags: 'a' });
}

function log(category, msg) {
  const ts   = new Date().toLocaleTimeString('pt-BR');
  const col  = COLORS[category] || COLORS.INFO;
  const line = `[${ts}][${category}] ${msg}`;
  console.log(`${col}${line}${COLORS.RESET}`);
  if (config.logToFile) {
    ensureLogDir();
    if (logStream) logStream.write(line + '\n');
  }
}

module.exports = {
  info:        (m) => log('INFO',        m),
  survival:    (m) => log('SURVIVAL',    m),
  mining:      (m) => log('MINING',      m),
  craft:       (m) => log('CRAFT',       m),
  combat:      (m) => log('COMBAT',      m),
  exploration: (m) => log('EXPLORATION', m),
  nether:      (m) => log('NETHER',      m),
  end:         (m) => log('END',         m),
  recovery:    (m) => log('RECOVERY',    m),
  learning:    (m) => log('LEARNING',    m),
  error:       (m) => log('ERROR',       m),
};
