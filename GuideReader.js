const fs   = require('fs');
const path = require('path');
const log  = require('./Logger');

const GUIDE_PATH = path.resolve(__dirname, '../../dragon_guide.txt');

/**
 * Lê e parseia o arquivo dragon_guide.txt.
 * Retorna array de etapas:
 * [{ id, name, requires[], checkKey, checkOp, checkValue, description }]
 */
function parseGuide() {
  const content = fs.readFileSync(GUIDE_PATH, 'utf8');
  const steps   = [];
  const lines   = content.split('\n');

  let current = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;

    // Nova etapa: [ID] nome
    const stepMatch = line.match(/^\[(\d+)\]\s+(\S+)/);
    if (stepMatch) {
      if (current) steps.push(current);
      current = {
        id:          parseInt(stepMatch[1]),
        name:        stepMatch[2],
        description: '',
        requires:    [],
        checkKey:    null,
        checkOp:     '=',
        checkValue:  true,
      };
      continue;
    }

    if (!current) continue;

    if (line.startsWith('DESCRICAO:')) {
      current.description = line.replace('DESCRICAO:', '').trim();
    } else if (line.startsWith('REQUER:')) {
      current.requires = line.replace('REQUER:', '').split(',').map(x => parseInt(x.trim())).filter(Boolean);
    } else if (line.startsWith('CHECAR:')) {
      const check = line.replace('CHECAR:', '').trim();
      // Formato: key >= value | key = value | key = true
      const m = check.match(/(\w+)\s*(>=|<=|=|>|<)\s*(.+)/);
      if (m) {
        current.checkKey   = m[1];
        current.checkOp    = m[2];
        current.checkValue = isNaN(m[3]) ? (m[3] === 'true') : parseFloat(m[3]);
      }
    }
  }
  if (current) steps.push(current);
  return steps;
}

/**
 * Dado o estado atual do bot (objeto key→valor), retorna a próxima
 * etapa pendente respeitando dependências.
 */
function getNextStep(botState) {
  const steps = parseGuide();
  const done  = new Set();

  for (const step of steps) {
    if (isStepComplete(step, botState)) {
      done.add(step.id);
    }
  }

  for (const step of steps) {
    if (done.has(step.id)) continue;
    const depsOk = step.requires.every(r => done.has(r));
    if (depsOk) {
      log.info(`[Guia] Próxima etapa identificada: [${step.id}] ${step.name}`);
      return step;
    }
  }

  log.info('[Guia] Nenhuma etapa nova encontrada — bot deve explorar livremente');
  return null;
}

function isStepComplete(step, botState) {
  if (!step.checkKey) return false;
  const val = botState[step.checkKey];
  if (val === undefined || val === null) return false;
  switch (step.checkOp) {
    case '>=': return val >= step.checkValue;
    case '<=': return val <= step.checkValue;
    case '>':  return val >  step.checkValue;
    case '<':  return val <  step.checkValue;
    case '=':  return val == step.checkValue; // eslint-disable-line eqeqeq
    default:   return false;
  }
}

function getAllSteps()   { return parseGuide(); }
function getStep(id)    { return parseGuide().find(s => s.id === id) || null; }

module.exports = { getNextStep, isStepComplete, getAllSteps, getStep };
