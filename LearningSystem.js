const log    = require('../persistence/Logger');
const memory = require('../persistence/Memory');

class LearningSystem {
  constructor(bot) {
    this.bot = bot;
    this.sessionStart = Date.now();
    this.sessionDeaths = 0;
    this.sessionKills  = 0;
  }

  // ─── Registrar ação ───────────────────────────────────────────
  recordAction(context, action, success, notes = '') {
    memory.addExperience({ context, action, success, notes });
    memory.recordStrategy(`${context}_${action}`, success);
    log.learning(`[${success ? 'OK' : 'FAIL'}] ${context}:${action} — ${notes}`);
  }

  // ─── Decidir estratégia com base no histórico ─────────────────
  chooseBestStrategy(options) {
    // options: [{ name, fn }]
    const scored = options.map(opt => ({
      ...opt,
      score: memory.getStrategy(opt.name).pontuacao,
    }));
    scored.sort((a, b) => b.score - a.score);
    const best = scored[0];
    log.learning(`Estratégia escolhida: ${best.name} (pontuação ${best.score})`);
    return best;
  }

  // ─── Avaliar se uma estratégia é segura ───────────────────────
  isSafe(strategyName, threshold = -2) {
    return memory.isStrategySafe(strategyName, threshold);
  }

  // ─── Relatório de aprendizado ─────────────────────────────────
  report() {
    const stats = memory.learningStats();
    const uptime = Math.round((Date.now() - this.sessionStart) / 60000);
    log.learning(`════════ RELATÓRIO DE APRENDIZADO ════════`);
    log.learning(`Mortes totais    : ${stats.deaths}`);
    log.learning(`Estratégias      : ${stats.totalStrategies}`);
    log.learning(`Uptime sessão    : ${uptime} min`);
    log.learning(`Melhores estratégias:`);
    stats.best.forEach(([name, s]) => log.learning(`  ✓ ${name} (${s.pontuacao})`));
    log.learning(`Piores estratégias:`);
    stats.worst.forEach(([name, s]) => log.learning(`  ✗ ${name} (${s.pontuacao})`));
    return stats;
  }

  // ─── Registrar morte ─────────────────────────────────────────
  onDeath(cause = 'unknown') {
    this.sessionDeaths++;
    memory.addMistake({ type: 'death', cause });
    log.learning(`Morte #${this.sessionDeaths} nesta sessão — causa: ${cause}`);
  }
}

module.exports = LearningSystem;
