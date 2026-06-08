const fs = require('fs');
const path = require('path');
const config = require('../../config');

const FILES = {
  experiences: 'experiences.json',
  mistakes:    'mistakes.json',
  strategies:  'strategies.json',
  knowledge:   'knowledge.json',
  worldData:   'worldData.json',
  deaths:      'deaths.json',
  progress:    'progress.json',
};

class Memory {
  constructor() {
    this.dir = path.resolve(config.memoryDir);
    this._ensure();
    this.data = {};
    for (const [key, file] of Object.entries(FILES)) {
      this.data[key] = this._load(file);
    }
  }

  _ensure() {
    if (!fs.existsSync(this.dir)) fs.mkdirSync(this.dir, { recursive: true });
  }

  _load(file) {
    const fp = path.join(this.dir, file);
    if (!fs.existsSync(fp)) return {};
    try { return JSON.parse(fs.readFileSync(fp, 'utf8')); }
    catch { return {}; }
  }

  _save(key) {
    const fp = path.join(this.dir, FILES[key]);
    fs.writeFileSync(fp, JSON.stringify(this.data[key], null, 2));
  }

  // ─── Progresso do guia ────────────────────────────────────────
  getProgress() { return this.data.progress || {}; }

  setProgress(stepId, value = true) {
    this.data.progress[stepId] = value;
    this._save('progress');
  }

  isStepDone(stepId) { return !!this.data.progress[stepId]; }

  // ─── Dados do mundo ───────────────────────────────────────────
  setWorld(key, value) {
    this.data.worldData[key] = value;
    this._save('worldData');
  }

  getWorld(key, def = null) {
    return this.data.worldData[key] !== undefined ? this.data.worldData[key] : def;
  }

  // ─── Mortes ───────────────────────────────────────────────────
  recordDeath(info) {
    if (!Array.isArray(this.data.deaths)) this.data.deaths = [];
    this.data.deaths.push({ ...info, timestamp: Date.now() });
    this._save('deaths');
  }

  getLastDeath() {
    if (!Array.isArray(this.data.deaths) || !this.data.deaths.length) return null;
    return this.data.deaths[this.data.deaths.length - 1];
  }

  // ─── Estratégias de aprendizado ──────────────────────────────
  recordStrategy(name, success) {
    if (!this.data.strategies[name]) {
      this.data.strategies[name] = { sucessos: 0, falhas: 0, pontuacao: 0 };
    }
    const s = this.data.strategies[name];
    if (success) { s.sucessos++; s.pontuacao++; }
    else         { s.falhas++;   s.pontuacao--; }
    this._save('strategies');
  }

  getStrategy(name) {
    return this.data.strategies[name] || { sucessos: 0, falhas: 0, pontuacao: 0 };
  }

  isStrategySafe(name, minScore = -3) {
    return this.getStrategy(name).pontuacao >= minScore;
  }

  getStrategyStats() { return this.data.strategies; }

  // ─── Experiências ─────────────────────────────────────────────
  addExperience(entry) {
    if (!Array.isArray(this.data.experiences)) this.data.experiences = [];
    this.data.experiences.push({ ...entry, timestamp: Date.now() });
    if (this.data.experiences.length > 500) this.data.experiences.shift();
    this._save('experiences');
  }

  // ─── Erros ────────────────────────────────────────────────────
  addMistake(entry) {
    if (!Array.isArray(this.data.mistakes)) this.data.mistakes = [];
    this.data.mistakes.push({ ...entry, timestamp: Date.now() });
    this._save('mistakes');
  }

  // ─── Conhecimento geral ──────────────────────────────────────
  setKnowledge(key, value) {
    this.data.knowledge[key] = value;
    this._save('knowledge');
  }

  getKnowledge(key, def = null) {
    return this.data.knowledge[key] !== undefined ? this.data.knowledge[key] : def;
  }

  // ─── Salvar tudo ─────────────────────────────────────────────
  saveAll() {
    for (const key of Object.keys(FILES)) this._save(key);
  }

  // ─── Resumo de aprendizado ───────────────────────────────────
  learningStats() {
    const deaths = Array.isArray(this.data.deaths) ? this.data.deaths.length : 0;
    const strats = this.data.strategies;
    const best  = Object.entries(strats).sort((a, b) => b[1].pontuacao - a[1].pontuacao).slice(0, 3);
    const worst = Object.entries(strats).sort((a, b) => a[1].pontuacao - b[1].pontuacao).slice(0, 3);
    return { deaths, best, worst, totalStrategies: Object.keys(strats).length };
  }
}

module.exports = new Memory();
