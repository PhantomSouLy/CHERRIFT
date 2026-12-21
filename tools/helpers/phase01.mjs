import assert from "node:assert/strict";

// Runs inside browser_stress's isolated origin with an in-memory player.
export async function measureLocalMenus(page, cdp, summary) {
  const metrics = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics
    .filter(m => /^(LayoutCount|RecalcStyleCount|ScriptDuration|TaskDuration|JSHeapUsedSize|Nodes|JSEventListeners)$/.test(m.name))
    .map(m => [m.name, m.value]));
  const before = await metrics();
  const samples = await page.evaluate(async () => {
    const list = [];
    const settle = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    let clicks = 0, mutations = 0;
    const count = e => { if (e.target.closest?.("[data-v096-skill-branch]")) clicks++; };
    document.addEventListener("click", count, true);
    const observer = new MutationObserver(records => { mutations += records.length; });
    observer.observe(document.body, {subtree:true, childList:true});
    async function measure(action, run) {
      clicks = mutations = 0;
      const start = performance.now();
      await run();
      const actionMs = performance.now() - start;
      await settle();
      list.push({action, actionMs, twoFrameMs:performance.now()-start, clicks, mutations});
    }
    try {
      for (let i=0; i<5; i++) {
        await measure("gear", () => UI.open("gear"));
        const cards = () => document.querySelectorAll("#gearInventoryGridV0560 [data-v0560-item-id]");
        if (cards().length !== 70) throw Error("Gear fixture size "+cards().length);
        const item = UI.save.inventory.find(x => x.id==="bench-0");
        const attack = () => document.getElementById("gearAtkV0560").textContent;
        const initialAttack = attack();
        const retained = document.querySelector('[data-v0560-item-id="bench-1"]');
        await measure("equip", () => UI.equipGear(item.id));
        if (UI.save.equipped[item.slot]?.id!==item.id || cards().length!==69) throw Error("equip mismatch");
        if (attack()===initialAttack) throw Error("stale equipped attack");
        await measure("unequip", () => UI.unequipGear(item.slot));
        if (UI.save.equipped[item.slot] || cards().length!==70) throw Error("unequip mismatch: "+cards().length);
        if (attack()!==initialAttack) throw Error("stale unequipped attack");
        list.at(-1).retainedCard = !!retained?.isConnected;
        if (i>0 && !retained?.isConnected) throw Error("unchanged Gear card was rebuilt");
        for (const locked of [true,false]) {
          await measure("lock", () => UI.toggleGearLockV050(item.id));
          if (!!UI.save.inventory.find(x=>x.id===item.id)?.locked!==locked) throw Error("lock mismatch");
        }
        const category = key => document.querySelector('[data-cg-category="'+key+'"]');
        if (category("weapon")) {
          await measure("filter", () => category("weapon").click());
          if ([...cards()].filter(x=>!x.classList.contains("cg-filtered")).length!==10) throw Error("filter mismatch");
          await measure("filter", () => category("all").click());
        }
        await measure("upgrade", () => UI.open("playerUpgrade"));
        if (!CHERRIFT_LAYOUT.isPhone) {
          const buttons = document.querySelectorAll(".cc-map [data-cc-select]");
          if (buttons.length!==25 || document.querySelectorAll(".cc-link").length!==15) throw Error("skill graph incomplete");
          if (window.CHERRIFT_V082?.skillTreeSnapshot && clicks) throw Error("skill graph triggered native clicks");
          for (const card of document.querySelectorAll("[data-v096-skill-card]")) {
            const id = card.querySelector("[data-v082-skill]").dataset.v082Skill;
            const button = [...buttons].find(b=>b.dataset.ccSelect===id);
            if (button?.querySelector("small")?.textContent!==card.dataset.v096Rank ||
                button.querySelector(".cc-node-label").textContent!==card.dataset.v096Name) throw Error("skill mismatch "+id);
          }
        }
        await measure("menu", () => UI.open("menu"));
      }
    } finally {
      observer.disconnect();
      document.removeEventListener("click",count,true);
    }
    return list;
  });
  const after = await metrics();
  const result = {};
  for (const action of new Set(samples.map(s=>s.action))) {
    const rows = samples.filter(s=>s.action===action);
    result[action] = {actionMs:summary(rows.map(s=>s.actionMs)),twoFrameMs:summary(rows.map(s=>s.twoFrameMs)),
      clicks:rows.reduce((n,s)=>n+s.clicks,0),medianMutations:summary(rows.map(s=>s.mutations)).median};
  }
  assert.equal(result.equip.actionMs.count,5);
  return {before,after,samples,summary:result};
}
