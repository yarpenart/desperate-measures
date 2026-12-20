import {
  MODULE_ID,
  SETTINGS,
  FLAGS
} from "../constants/constants.js";

export class BloodiedManager {
  static getEffectiveMaximum(actor) {
    const hp = actor?.system?.attributes?.hp;
    const maximum = Number(hp?.effectiveMax ?? (Number(hp?.max ?? 0) + Number(hp?.tempmax ?? 0)));
    return Number.isFinite(maximum) ? Math.max(0, maximum) : 0;
  }

  static getThreshold() {
    const percentage = Number(
      game.settings.get(
        MODULE_ID,
        SETTINGS.BLOODIED_THRESHOLD
      )
    );

    return percentage / 100;
  }

  static allowZeroHP() {
    return game.settings.get(
      MODULE_ID,
      SETTINGS.ALLOW_ZERO_HP
    );
  }

  static requiresCombat() {
    return game.settings.get(
      MODULE_ID,
      SETTINGS.REQUIRE_COMBAT
    );
  }

  static isCombatActive() {
    const combat = game.combat;

    return Boolean(
      combat &&
      combat.started
    );
  }

  static isBloodied(actor) {
    if (!actor) return false;

    const hp =
      actor.system?.attributes?.hp;

    if (!hp) return false;

    const current = Number(
      hp.value ?? 0
    );

    const maximum = this.getEffectiveMaximum(actor);

    if (maximum <= 0) {
      return false;
    }

    if (
      current <= 0 &&
      !this.allowZeroHP()
    ) {
      return false;
    }

    if (
      this.requiresCombat() &&
      !this.isCombatActive()
    ) {
      return false;
    }

    const threshold =
      maximum * this.getThreshold();

    return current <= threshold;
  }

  // HP and combat hooks run on every connected client. Only one client may
  // persist the derived flag, even when several players own this character.
  static canSync(actor) {
    const user = game.user;
    if (!user || !actor.isOwner || actor.pack || actor.canUserModify?.(user, "update") === false) return false;
    const writer = game.users?.activeGM ?? actor.primaryUpdater;
    if (writer?.id) return writer.id === user.id;
    // Some synthetic actors have no primary updater. Use the same election
    // on every client when playing without an active GM.
    const candidates = Array.from(game.users?.values?.() ?? [])
      .filter(u => u.active && actor.testUserPermission?.(u, "OWNER"))
      .map(u => u.id).sort();
    return candidates[0] === user.id;
  }

  static pending = new WeakMap();

  static async update(actor) {
    if (!actor) return false;
    if (!this.canSync(actor)) return this.isBloodied(actor);

    // Re-read HP and ownership after any earlier write, including a change
    // from bloodied to healthy while the first update was in flight.
    const prior = this.pending.get(actor);
    const task = (prior ?? Promise.resolve()).catch(() => {}).then(async () => {
      const bloodied = this.isBloodied(actor);
      if (this.canSync(actor) && actor.getFlag(MODULE_ID, FLAGS.BLOODIED) !== bloodied) {
        await actor.setFlag(MODULE_ID, FLAGS.BLOODIED, bloodied);
      }
      return bloodied;
    });
    this.pending.set(actor, task);
    try { return await task; }
    finally { if (this.pending.get(actor) === task) this.pending.delete(actor); }
  }
}
