const log = require('../persistence/Logger');

const TOOL_TIERS = ['diamond', 'iron', 'stone', 'wooden', 'golden'];
const ARMOR_TYPES = ['helmet', 'chestplate', 'leggings', 'boots'];

class InventoryManager {
  constructor(bot) {
    this.bot = bot;
  }

  // ─── Contagem de itens ────────────────────────────────────────
  count(itemName) {
    return this.bot.inventory.items()
      .filter(i => i.name.includes(itemName))
      .reduce((s, i) => s + i.count, 0);
  }

  has(itemName, qty = 1) {
    return this.count(itemName) >= qty;
  }

  getItem(itemName) {
    return this.bot.inventory.items().find(i => i.name.includes(itemName)) || null;
  }

  getAllItems() {
    return this.bot.inventory.items();
  }

  // ─── Equipamento ─────────────────────────────────────────────
  async equipBest(type) {
    // type: 'sword', 'pickaxe', 'axe', 'shovel', 'armor'
    for (const tier of TOOL_TIERS) {
      const item = this.getItem(`${tier}_${type}`);
      if (item) {
        try {
          await this.bot.equip(item, 'hand');
          log.info(`Equipado: ${item.name}`);
          return true;
        } catch {}
      }
    }
    return false;
  }

  async equipBestArmor() {
    for (const part of ['helmet','chestplate','leggings','boots']) {
      for (const tier of TOOL_TIERS) {
        const item = this.getItem(`${tier}_${part}`);
        if (item) {
          try {
            const slot = part === 'helmet' ? 'head'
              : part === 'chestplate' ? 'torso'
              : part === 'leggings'   ? 'legs'
              : 'feet';
            await this.bot.equip(item, slot);
            log.info(`Armadura equipada: ${item.name}`);
            break;
          } catch {}
        }
      }
    }
  }

  // ─── Status do inventário ─────────────────────────────────────
  freeSlots() {
    return 36 - this.bot.inventory.items().length;
  }

  isFull() {
    return this.freeSlots() <= 2;
  }

  // ─── Sumário de recursos ──────────────────────────────────────
  summary() {
    const items = this.bot.inventory.items();
    const map   = {};
    for (const i of items) map[i.name] = (map[i.name] || 0) + i.count;
    return map;
  }

  // ─── Melhor arma disponível ───────────────────────────────────
  bestWeapon() {
    for (const tier of TOOL_TIERS) {
      const item = this.getItem(`${tier}_sword`);
      if (item) return item;
    }
    for (const tier of TOOL_TIERS) {
      const item = this.getItem(`${tier}_axe`);
      if (item) return item;
    }
    return null;
  }

  // ─── Comida disponível ────────────────────────────────────────
  foodItem() {
    const foods = ['cooked_beef','cooked_porkchop','cooked_chicken','cooked_mutton',
                   'bread','cooked_salmon','cooked_cod','golden_carrot','carrot','apple',
                   'beef','porkchop','chicken','mutton'];
    for (const f of foods) {
      const item = this.getItem(f);
      if (item) return item;
    }
    return null;
  }

  // ─── Build a "bot state" object for GuideReader ───────────────
  buildBotState() {
    const state = {};

    const add = (key, name, qty = 1) => {
      const n = this.count(name);
      state[key] = n;
      if (qty === 1) state[`has_${key}`] = n >= 1;
    };

    state.log_count         = this.count('log') + this.count('wood');
    state.planks_count      = this.count('planks');
    state.stick_count       = this.count('stick');
    state.cobblestone_count = this.count('cobblestone');
    state.coal_count        = this.count('coal');
    state.torch_count       = this.count('torch');
    state.iron_ore_count    = this.count('iron_ore') + this.count('raw_iron');
    state.iron_ingot_count  = this.count('iron_ingot');
    state.gold_ore_count    = this.count('gold_ore') + this.count('raw_gold');
    state.redstone_count    = this.count('redstone');
    state.diamond_count     = this.count('diamond');
    state.obsidian_count    = this.count('obsidian');
    state.blaze_rod_count   = this.count('blaze_rod');
    state.blaze_powder_count= this.count('blaze_powder');
    state.ender_pearl_count = this.count('ender_pearl');
    state.eye_of_ender_count= this.count('ender_eye');
    state.bucket_count      = this.count('bucket') + this.count('water_bucket') + this.count('lava_bucket');
    state.food_count        = this._totalFood();
    state.cooked_food_count = this._totalCookedFood();

    // Tools / armor
    state.has_crafting_table   = this.has('crafting_table');
    state.has_furnace          = this.has('furnace');
    state.has_wooden_pickaxe   = this.has('wooden_pickaxe');
    state.has_stone_pickaxe    = this.has('stone_pickaxe');
    state.has_stone_sword      = this.has('stone_sword');
    state.has_stone_shovel     = this.has('stone_shovel');
    state.has_stone_axe        = this.has('stone_axe');
    state.has_iron_pickaxe     = this.has('iron_pickaxe');
    state.has_iron_sword       = this.has('iron_sword');
    state.has_diamond_pickaxe  = this.has('diamond_pickaxe');
    state.has_diamond_sword    = this.has('diamond_sword');

    const ironArmor = ['iron_helmet','iron_chestplate','iron_leggings','iron_boots'];
    state.iron_armor_complete  = ironArmor.every(a => this.has(a));

    const diamArmor = ['diamond_helmet','diamond_chestplate','diamond_leggings','diamond_boots'];
    state.diamond_armor_complete = diamArmor.every(a => this.has(a));

    return state;
  }

  _totalFood() {
    const all = ['cooked_beef','cooked_porkchop','cooked_chicken','cooked_mutton',
                 'bread','cooked_salmon','cooked_cod','golden_carrot','carrot',
                 'apple','beef','porkchop','chicken','mutton','potato','baked_potato'];
    return all.reduce((s, f) => s + this.count(f), 0);
  }

  _totalCookedFood() {
    const cooked = ['cooked_beef','cooked_porkchop','cooked_chicken','cooked_mutton',
                    'cooked_salmon','cooked_cod','baked_potato','bread'];
    return cooked.reduce((s, f) => s + this.count(f), 0);
  }
}

module.exports = InventoryManager;
