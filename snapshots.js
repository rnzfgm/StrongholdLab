// Keep shop observations separate from completed rounds. Never infer transactions.
export function snapshot(base, scan) {
  const same = !!scan.round && scan.round === base.round;
  const previous = {
    round: base.round, field: base.field, bench: base.bench, layers: base.layers,
    gold: base.gold, index: base.index || 1,
    shop: base.shop.map(p => ({name:p.name || p.raw || "未识别", cost:p.cost})),
  };
  const past = base.past.slice();
  if (!same && base.round) past.push(previous);
  return {
    past: past.slice(-40),
    index: same ? previous.index + 1 : 1,
    observations: same ? [...(base.observations || []), previous].slice(-20) : [],
    maxLevel:!!scan.maxLevel, gear:scan.gear || [],
    refreshes:scan.refreshes??null, refreshPrice:scan.refreshPrice??null, frozen:scan.frozen??null,
    round:scan.round, upgrade:scan.upgrade, gold:scan.gold, layers:scan.layers, shop:scan.shop,
  };
}
