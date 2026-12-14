/* Debug controls injected only by the loopback preview server. */
(() => {
  'use strict';
  if (!window.CHERRIFT_PREVIEW || location.hostname !== '127.0.0.1') return;

  const currencies = {
    coins:'CCoin', bloomGems:'Bloom Shard', sakuraEssence:'Rift Essence',
    scrap:'Scrap', energy:'Energy'
  };
  const rewards = {
    'chest.common':'Common láda', 'chest.rare':'Rare láda',
    'chest.epic':'Epic láda', 'chest.legendary':'Legendary láda',
    'material.copper':'Copper Stone', 'material.silver':'Silver Stone',
    'material.iron':'Iron', 'material.steel':'Steel',
    'material.royal':'Royal', 'material.magical':'Magical'
  };
  const options = choices => Object.entries(choices).map(([value,label]) =>
    `<option value="${value}">${label}</option>`).join('');
  const markup = `
    <fieldset data-debug-menu>
      <legend>Menü · helyi tesztmentés</legend>
      <form data-debug-action="currency">
        <label>Pénznem<select name="kind">${options(currencies)}</select></label>
        <label>Mennyiség<input name="amount" type="number" min="1" max="1000000" value="1000" required></label>
        <button>Jóváírás</button>
      </form>
      <form data-debug-action="reward">
        <label>Jutalom<select name="kind">${options(rewards)}</select></label>
        <label>Darab<input name="amount" type="number" min="1" max="9999" value="1" required></label>
        <button>Jutalom adása</button>
      </form>
      <form data-debug-action="account-level">
        <label>Célszint<input name="amount" type="number" min="1" max="30" value="21" required></label>
        <button>Szint beállítása</button>
        <button type="button" data-debug-command="next-account-level">+1 szint</button>
      </form>
      <div class="preview-actions"><button type="button" data-debug-command="training">Tesztpálya indítása</button></div>
    </fieldset>
    <fieldset data-debug-run hidden>
      <legend>In-game · aktuális futam</legend>
      <form data-debug-action="spawn">
        <label>Ellenfél<select name="kind"><option value="">Pálya szerinti mob</option></select></label>
        <label>Darab<input name="amount" type="number" min="1" max="50" value="1" required></label>
        <button>Spawn</button>
      </form>
      <div class="preview-actions">
        <button type="button" data-debug-command="level">+1 futamszint</button>
        <button type="button" data-debug-command="builder">Skill Builder</button>
        <button type="button" data-debug-command="heal">Teljes HP</button>
        <button type="button" data-debug-command="cooldown">Skill cooldown nullázása</button>
      </div>
      <div class="preview-actions">
        <button type="button" data-debug-command="victory">Victory szimuláció</button>
        <button type="button" class="preview-danger" data-debug-command="defeat">Defeat szimuláció</button>
      </div>
    </fieldset>
    <output class="preview-feedback" role="status"></output>`;

  function amountFor(form) {
    const input = form.elements.amount;
    const amount = input.valueAsNumber;
    if (!Number.isSafeInteger(amount) || amount < Number(input.min) || amount > Number(input.max)) {
      throw new Error('Adj meg egy egész számot a mező megadott tartományában.');
    }
    return amount;
  }

  function setAccountLevel(save, level) {
    const progression = window.CHERRIFT_GEAR_REWORK;
    const account = save.account ||= {};
    let totalXp = 0;
    for (let rank = 1; rank < level; rank++) totalXp += progression.xpCost(rank);
    Object.assign(account,{level,xp:0,totalXp});
    progression.normalizeAccount(account);
    return `Fiókszint: ${account.level} / 30.`;
  }

  function updateSave(action, form) {
    const kind = form?.elements.kind?.value;
    const amount = form ? amountFor(form) : 0;
    return window.CHERRIFT_PREVIEW_EDIT_SAVE(save => {
      if (action === 'account-level') return setAccountLevel(save,amount);
      if (action === 'next-account-level') {
        const level = Number(save.account?.level) || 1;
        if (level >= 30) return 'Elérted a 30. szintet.';
        return setAccountLevel(save,level+1);
      }
      if (action === 'currency' && Object.hasOwn(currencies,kind)) {
        save[kind] = (Number(save[kind]) || 0) + amount;
        if (kind === 'bloomGems') save.blossomGems = save.bloomGems;
        return `+${amount} ${currencies[kind]} · egyenleg: ${save[kind]}.`;
      }
      if (action === 'reward' && Object.hasOwn(rewards,kind)) {
        window.CHERRIFT_ECONOMY_V11.applyReward(save,{resources:{[kind]:amount}});
        return `+${amount} ${rewards[kind]}.`;
      }
      throw new Error('Ismeretlen jutalom vagy pénznem.');
    }).then(message => {
      window.UI?.refreshMenu?.();
      window.UI?.renderGear?.();
      window.CHERRIFT_V082?.refresh?.();
      window.CHERRIFT_ELEMENTAL?.render?.();
      window.dispatchEvent(new CustomEvent('cherrift:economychange'));
      return message;
    });
  }

  function spawn(game, form) {
    const type = form.elements.kind.value;
    const enemies = window.CHERRIFT_V040.enemies;
    if (type && !Object.hasOwn(enemies,type)) throw new Error('Ismeretlen ellenféltípus.');
    const quantity = amountFor(form);
    let spawned = 0;
    for (; spawned < quantity && game.enemies.length < 100; spawned++) {
      if (!game.spawnEnemy(type || null, Boolean(type && enemies[type].boss))) break;
      const enemy = game.enemies.at(-1);
      const angle = Math.atan2(enemy.y - game.player.y, enemy.x - game.player.x);
      const radius = Math.max(75, Math.min(230, Math.min(game.w,game.h) * .28 / (game.zoom || 1)));
      enemy.x = game.player.x + Math.cos(angle) * radius;
      enemy.y = game.player.y + Math.sin(angle) * radius;
    }
    if (!spawned) throw new Error('A pálya ellenféllimitje betelt.');
    return `${spawned} / ${quantity} ellenfél megjelent.`;
  }

  function simulate(game, win) {
    const overlay = window.CHERRIFT_BATTLE_OVERLAY;
    const finish = window.CHERRIFT_ONLINE?.finishPreviewRun;
    if (!overlay || (window.__CHERRIFT_ONLINE_INSTALLED__ && !finish)) {
      throw new Error('Az eredményképernyő még nem áll készen.');
    }
    game.mode = win ? 'stageclear' : 'gameover';
    window.CHERRIFT_V0931?.rollbackUnsecured?.(game);
    window.CHERRIFT_SKILL_BUILDER?.clearRun?.(game);
    if (!win) {
      game.player.hp = 0;
      document.body.classList.remove('is-playing');
    }
    const promise = Promise.resolve(finish?.(game)).then(() => ({
      items:[], xp:0, stars:win ? 3 : 0, confirmed:false
    }));
    game.__cherriftBattleReceipt = {stageState:game.stageState,promise};
    overlay.showResult(game,win);
    return win ? 'Victory szimuláció elindítva.' : 'Defeat szimuláció elindítva.';
  }

  async function startTraining(game) {
    const stage = window.CHERRIFT_V040?.stages?.find(entry => entry.training);
    if (!stage || !window.CHERRIFT_PREBETA?.isStageUnlocked?.(stage,game.save)) {
      throw new Error('A tesztpályához aktív GM title szükséges.');
    }
    const previous = game.save.selectedStageId;
    game.save.selectedStageId = stage.id;
    try {
      if (await game.start() === false) throw new Error('A tesztpálya indítása sikertelen.');
    } catch (error) {
      game.save.selectedStageId = previous;
      throw error;
    }
    return 'Tesztpálya elindítva.';
  }

  function mount(panel) {
    const menu = panel.querySelector('[data-debug-menu]');
    const run = panel.querySelector('[data-debug-run]');
    const feedback = panel.querySelector('output');
    const mobSelect = run.querySelector('select');
    let pending = false;
    for (const [type,enemy] of Object.entries(window.CHERRIFT_V040?.enemies || {})) {
      mobSelect.add(new Option(enemy.name || type,type));
    }

    function sync() {
      const game = window.UI?.game;
      const mode = game?.mode;
      menu.hidden = mode !== 'menu';
      menu.disabled = pending || !window.UI?.save;
      run.hidden = !game?.stage || !game.player || !['playing','level','paused'].includes(mode);
      run.disabled = pending || mode !== 'playing';
      if (!panel.hidden && !panel.hasAttribute('data-collapsed') && !pending &&
          !feedback.value && run.disabled && !run.hidden) {
        feedback.textContent = 'A futam folytatása után elérhető.';
      }
      if (!run.disabled && feedback.value === 'A futam folytatása után elérhető.') feedback.textContent = '';
    }

    async function perform(action, form) {
      if (pending) return;
      const game = window.UI?.game;
      if (!game || !['menu','playing'].includes(game.mode)) return;
      pending = true;
      sync();
      try {
        let message;
        if (game.mode === 'menu') {
          message = action === 'training' ? await startTraining(game) : await updateSave(action,form);
        } else {
          const player = game.player;
          switch (action) {
            case 'spawn': message = spawn(game,form); break;
            case 'level':
              player.xp = player.xpNext;
              game.gainXp(0);
              window.UI.updateHUD?.(game);
              message = `Futamszint: ${player.level}.`;
              break;
            case 'builder':
              if (!window.CHERRIFT_SKILL_BUILDER?.open(game)) throw new Error('A Skill Builder nem nyitható meg.');
              panel.querySelector('[data-preview-fold]').click();
              break;
            case 'heal':
              player.hp = player.maxHp;
              window.UI.updateHUD?.(game);
              message = 'HP feltöltve.';
              break;
            case 'cooldown':
              player.skillTimer = 0;
              window.UI.updateHUD?.(game);
              message = 'Az aktív skill újra használható.';
              break;
            case 'victory':
            case 'defeat':
              message = simulate(game,action === 'victory');
              panel.querySelector('[data-preview-fold]').click();
              break;
          }
        }
        feedback.textContent = message || '';
        feedback.removeAttribute('data-error');
      } catch (error) {
        feedback.textContent = error.message || 'A Debug művelet sikertelen.';
        feedback.setAttribute('data-error','');
      } finally {
        pending = false;
        sync();
      }
    }

    panel.addEventListener('submit',event => {
      event.preventDefault();
      const form = event.target;
      if (form.dataset.debugAction) void perform(form.dataset.debugAction,form);
    });
    panel.addEventListener('click',event => {
      const button = event.target.closest('[data-debug-command]');
      if (button && !button.disabled) void perform(button.dataset.debugCommand);
    });
    setInterval(() => { if (!panel.hidden) sync(); },200);
    sync();
  }

  window.CHERRIFT_PREVIEW_DEBUG = Object.freeze({markup,mount});
})();
