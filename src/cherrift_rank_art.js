(() => {
  // Fixed totals so adding achievements never demotes existing players.
  const tiers = [
    [0,'unranked'], [5,'copper'], [15,'bronze'], [25,'silver'], [40,'gold'],
    [55,'rose_gold'], [70,'platinum'], [90,'rose_quartz'], [110,'jade'],
    [130,'emerald'], [155,'diamond'], [180,'sovereign'], [205,'divine'],
    [235,'eternity'], [265,'nexus']
  ];
  const label = name => name.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
  function progress(score) {
    const points = Number.isSafeInteger(score) && score > 0 ? score : 0;
    const index = tiers.findLastIndex(([minimum]) => points >= minimum);
    const [,tier] = tiers[index], next = tiers[index+1];
    return {tier, name:label(tier), next:next ? label(next[1]) : '', remaining:next ? next[0]-points : 0};
  }
  function describe(rank,copy) {
    if (!rank.next) return copy('Legmagasabb rang','Highest rank');
    const {next,remaining} = rank;
    return copy(`${next} · még ${remaining} pont`,`${next} · ${remaining} point${remaining===1?'':'s'} to go`);
  }
  function art(name, trophy = false) {
    const tier = String(name ?? '').trim().toLowerCase().replace(/[ -]+/g, '_');
    if (tier==='unranked') return 'assets/ui/ranks/unranked.svg';
    if (!tiers.some(([,name])=>name===tier)) return '';
    const quality = document.documentElement.dataset.crystalQuality;
    const size = ['low', 'medium', 'high'].includes(quality) ? quality : 'medium';
    return `assets/ui/ranks/${trophy ? 'Tropy' : 'Rank'}/${size}/${tier}.webp`;
  }
  window.CHERRIFT_RANK_ART = Object.freeze({art,progress,describe});
})();
