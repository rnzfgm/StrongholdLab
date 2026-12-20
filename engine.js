import db from "./db.json" with { type: "json" };
const { o, a } = db;
export const modes = [
  "综合",
  "输出",
  "叠层",
  "最多盟约",
  "成长",
  "转型",
  "生存",
];
const reserve = ["远见", "奇迹", "投资人"];
const core = new Set([
  "炎",
  "萨尔贡",
  "维多利亚",
  "谢拉格",
  "阿戈尔",
  "叙拉古",
  "卡西米尔",
  "乌萨斯",
  "伊比利亚",
  "莱塔尼亚",
]);
export const tiers = Object.fromEntries(
  Object.entries(a).map(([k, [need, text]]) => {
    const threshold = [...text.matchAll(/<在场(\d+)名[^>]+>([^<]*)/g)].find(
      (m) => +m[1] > need,
    );
    return [
      k,
      {
        need,
        high: threshold ? +threshold[1] : null,
        effect: threshold?.[2] || "",
      },
    ];
  }),
);
export function price(s, n) {
  return (
    s.prices?.[n] ??
    (({ 铸铁: 2, 温蒂: 3 }[n] || 0) * (s.elite.includes(n) ? 2 : 1) || 1)
  );
}
// Compile one scoring table per search. Only materialize the full report
// for finalists. Preserve tag insertion order, including reserve-only tags.
function scorer(s) {
  const tags = Object.keys(a);
  const index = new Map(tags.map((k,i)=>[k,i]));
  const counts = new Uint16Array(tags.length);
  const enabled = new Uint8Array(tags.length);
  const order = [];
  const cards = new Map();
  function card(n) {
    let c = cards.get(n);
    if (!c) {
      const [t, keys, effect] = o[n];
      c = {
        ids:keys.map(k=>index.get(k)), elite:s.elite.includes(n),
        base:t*1.2 + Number(s.elite.includes(n))*5 + Number(s.field.includes(n))*.1,
        targets:keys.filter(k=>s.targets.includes(k)).length,
        stacks:effect.includes("持续叠加"),
      };
      cards.set(n,c);
    }
    return c;
  }
  const rules = tags.map(k=>{
    const def = ["坚守","助力","协防干员","不屈","聚合"].includes(k);
    const weight = (s.mode==="输出" && !def && !reserve.includes(k)) ||
      (s.mode==="生存" && def) || (s.mode==="成长" && reserve.includes(k)) ? 3 : 1;
    const target = s.targets.includes(k);
    const threshold = tiers[k].high;
    return {
      need:a[k][0], core:core.has(k), threshold,
      bonus:(threshold===6 ? 44 : 19)*weight + (target ? 12 : 0),
      points:Array.from({length:7},(_,i)=>
        (8+Math.min(20,(s.layers[k]||0)/6)+i)*weight +
        (target ? (s.mode==="转型" ? 45 : 12) : 0)),
    };
  });
  const reserves = reserve.map(k=>index.get(k));
  const harmony = index.get("调和"), skill = index.get("绝技");
  const seen = new Set();
  const line = [];
  function add(i) {
    if (!counts[i]++) order.push(i);
  }
  return (names,bench,report=true)=>{
    counts.fill(0);
    enabled.fill(0);
    order.length = line.length = 0;
    seen.clear();
    let elite=0;
    for (const n of names) {
      const c=card(n);
      line.push(c);
      if (seen.has(n)) continue;
      seen.add(n);
      for (const i of c.ids) add(i);
      if (c.elite) elite++;
    }
    const extra = [0,0,0];
    for (const n of bench) {
      if (seen.has(n)) continue;
      seen.add(n);
      for (const i of card(n).ids) {
        const j=reserves.indexOf(i);
        if (j>=0) extra[j]++;
      }
    }
    for (let j=0;j<reserves.length;j++)
      if (extra[j]) {
        const i=reserves[j];
        if (!counts[i]) order.push(i);
        counts[i]+=extra[j];
      }
    if (!counts[skill]) order.push(skill);
    counts[skill]=elite;
    const active=[], high=[], progress={};
    let score=0, total=0;
    for (const i of order) {
      const rule=rules[i], actual=counts[i], k=tags[i];
      const num=actual+Number(!!counts[harmony] && rule.core && actual>0);
      const effective=s.harmonyHigh ? num : actual;
      if (report) progress[k]={num,actual,effective};
      if (num<rule.need || (k==="独行" && num!==1)) continue;
      enabled[i]=1;
      total++;
      if (report) active.push(k);
      if (rule.threshold && effective>=rule.threshold) {
        if (report) high.push(k);
        score+=rule.bonus;
      }
      score+=rule.points[Math.min(actual,6)];
    }
    for (const c of line) {
      score+=c.base;
      for (let j=0;j<c.targets;j++) score+=s.mode==="转型" ? 16 : 3;
      if (c.stacks && c.ids.some(i=>enabled[i])) score+=s.mode==="叠层" ? 22 : 3;
    }
    return report ? {active,score,high,progress} :
      score+(s.mode==="最多盟约" ? 10000*total : 0);
  };
}

export function evaluate(names,bench,s) {
  return scorer(s)(names,bench);
}
function search(s, cap) {
  const owned = s.field.concat(s.bench);
  const sales = s.gold != null && s.allowSales !== false;
  const funds = s.gold ?? 0;
  const assets = owned.map((n, i) => ({
    n,
    i,
    value:
      !sales || s.lock.includes(n) || s.keep?.includes(n) ? 0 : price(s, n),
    penalty:
      1.6 +
      Number(i < s.field.length) * 0.15 +
      o[n][0] * 0.36 +
      Number(s.elite.includes(n)) * 5 +
      Number(o[n][1].some((k) => s.targets.includes(k))) * 2,
  }));
  const budget = funds + assets.reduce((sum, x) => sum + x.value, 0);
  const shop = s.shop.filter(
    (p) =>
      o[p.name] && Number.isFinite(p.cost) && p.cost >= 0 && p.cost <= budget,
  );
  const all = owned.concat(shop.map((p) => p.name)),
    plans = [],
    field = [],
    ids = [],
    used = new Set();
  const rate = scorer(s);
  const current = rate(s.field, s.bench);
  const limit = Math.min(all.length, s.limit);
  let tested = 0,
    cut = false;
  const score = (r) =>
    r.score + (s.mode === "最多盟约" ? 10000 * r.active.length : 0);
  function assess(cost) {
    if (field.length < limit && cost <= funds && field.length < owned.length)
      return;
    if (!s.lock.every((n) => field.includes(n))) return;
    const rest = assets.filter((x) => !used.has(x.i));
    const deficit = cost - funds,
      overflow = rest.length - s.capacity;
    const possible = rest.reduce((a, x) => a + x.value, 0);
    if (deficit > possible) return;
    // With free field slots, a smaller roster makes sense only if every other unit must be sold.
    if (
      field.length < limit &&
      rest.length &&
      rest.some((x) => !x.value || possible - x.value >= deficit)
    )
      return;
    if (++tested > cap) {
      cut = true;
      return;
    }
    const reserveNames = rest.map(x=>x.n);
    const ceiling = rate(field,reserveNames,false) - cost * 0.22;
    if (plans.length === 3 && ceiling <= plans[2].rank) return;
    const initial = rate(field,reserveNames);
    const candidates = rest
      .filter((x) => x.value > 0)
      .sort((x, y) => x.penalty / x.value - y.penalty / y.value);
    const suffix = [0];
    for (let i = candidates.length - 1; i >= 0; i--)
      suffix.unshift(suffix[0] + candidates[i].value);
    let winner = null;
    const sold = new Set();
    function finance(start, revenue, loss) {
      if (
        ceiling - loss <= (winner?.rank ?? -Infinity) ||
        (plans.length === 3 && ceiling - loss <= plans[2].rank)
      )
        return;
      if (revenue >= deficit && sold.size >= overflow) {
        const bench = rest.filter((x) => !sold.has(x.i)).map((x) => x.n);
        const r = sold.size ? rate(field, bench) : initial;
        const rank = score(r) - cost * 0.22 - loss;
        if (!winner || rank > winner.rank)
          winner = {
            ...r,
            bench,
            rank,
            revenue,
            sell: [...sold].map((i) => owned[i]),
            saleZones: [...sold].map(i => i<s.field.length ? "战场" : "待机"),
          };
        return;
      }
      if (revenue + suffix[start] < deficit) return;
      const seen = new Set();
      for (let j = start; j < candidates.length; j++) {
        const x = candidates[j];
        if (seen.has(x.n)) continue;
        seen.add(x.n);
        sold.add(x.i);
        finance(j + 1, revenue + x.value, loss + x.penalty);
        sold.delete(x.i);
      }
    }
    finance(0, 0, 0);
    if (!winner) return;
    const key = field.slice().sort().join("|");
    const prior = plans.findIndex((p) => p.key === key);
    if (prior !== -1) {
      if (plans[prior].rank >= winner.rank) return;
      plans.splice(prior, 1);
    }
    plans.push({
      ...winner,
      key,
      field: [...field],
      cost,
      buy: ids.filter((i) => i >= owned.length).map((i) => all[i]),
      balance: funds + winner.revenue - cost,
    });
    plans.sort((x, y) => y.rank - x.rank);
    plans.splice(3);
  }
  function visit(start, cost, available) {
    if (cut) return;
    if (
      field.length === limit ||
      field.length >= owned.length ||
      (cost > funds && field.length < limit)
    )
      assess(cost);
    if (field.length === limit) return;
    for (let i = start; i < all.length && !cut; i++) {
      const next = cost + (shop[i - owned.length]?.cost ?? 0),
        left = available - (assets[i]?.value ?? 0);
      if (
        next > left ||
        (i > start && all[i] === all[i - 1] && i < owned.length)
      )
        continue;
      field.push(all[i]);
      ids.push(i);
      used.add(i);
      visit(i + 1, next, left);
      used.delete(i);
      ids.pop();
      field.pop();
    }
  }
  visit(0, 0, budget);
  return { plans, tested: Math.min(tested, cap), cut, current };
}

// A pair consumes both originals on purchase. Resolve it before lineup search
// so neither copy can be sold to fund its own promotion.
export function solve(s) {
  const current = evaluate(s.field, s.bench, s);
  const owned = s.field.concat(s.bench);
  const ordinary = [], offers = new Map();
  const copies = new Map();
  for (const n of owned) copies.set(n, (copies.get(n) || 0) + 1);
  const cards = s.shop.filter(p => o[p.name] && Number.isFinite(p.cost) && p.cost >= 0)
    .sort((x,y) => x.cost - y.cost);
  for (const p of cards) {
    const n = p.name, count = copies.get(n) || 0;
    if (count < 2) {
      // Do not plan an unmodelled triple from multiple fresh shop slots.
      if (count + ordinary.filter(x => x.name === n).length < 2) ordinary.push(p);
      continue;
    }
    if (count !== 2 || offers.has(n) || !s.field.includes(n) ||
        s.elite.includes(n) || s.gold == null) continue;
    const links = o[n][1].filter(k => current.active.includes(k));
    if (links.length) offers.set(n, {name:n, cost:p.cost, links});
  }
  const pairs = [...offers.values()];
  if (!pairs.length) return search({...s, shop: ordinary}, 400000);

  const plans = [];
  let tested = 0, cut = false;
  // Normal stores have few slots. Bound manually entered oversized simulations.
  const branches = Math.min(2 ** pairs.length, 256);
  if (pairs.length > 8) cut = true;
  for (let mask = 0; mask < branches; mask++) {
    const promotions = pairs.slice(0,8).filter((_,i) => mask & (1 << i));
    const promoted = promotions.map(p => p.name);
    const cost = promotions.reduce((v,p) => v+p.cost,0);
    const keep = n => !promoted.includes(n);
    const state = {
      ...s, shop:ordinary, gold:s.gold-cost,
      field:s.field.filter(keep).concat(promoted),
      bench:s.bench.filter(keep),
      lock:[...new Set(s.lock.concat(promoted))],
      elite:s.elite.concat(promoted),
    };
    const branch = search(state, Math.floor((400000-tested)/(branches-mask)));
    tested += branch.tested;
    cut ||= branch.cut;
    for (const p of branch.plans) {
      // Value a free choice conservatively. Its unknown identity earns no tags.
      plans.push({...p, promotions, buy:promoted.concat(p.buy), cost:p.cost+cost,
        key:JSON.stringify([p.key,promoted]), rank:p.rank+8*promotions.length-cost*.22});
    }
  }
  plans.sort((a,b)=>b.rank-a.rank);
  return {current, plans:plans.slice(0,3), tested, cut};
}

// A free bench swap may already achieve the same covenant as a purchase.
export function evaluateOwned(s) {
  return search({...s, shop:[], allowSales:false},12000).plans[0];
}

// Finance a priority card even if keeping it on the bench scores no immediate
// field bonus. Extra reserve purchases must preserve active covenants and tiers.
export function fundKeyCard(s, card, current) {
  if (s.allowSales===false || s.gold==null || s.uncertain || card.cost<=s.gold) return;
  const pair = card.priority===3;
  const assets = s.bench.concat(s.field).map((name,i)=>({
    name,i,zone:i<s.bench.length?"待机":"战场",value:price(s,name)
  })).filter(x=>x.value>0 && x.name!==card.name && !s.lock.includes(x.name) &&
    !s.keep?.includes(x.name) && !s.elite.includes(x.name));
  let best, tested=0;
  const rate=scorer(pair?{...s,elite:s.elite.concat(card.name)}:s);
  const sold=[];
  function visit(start,revenue,loss,fieldSale) {
    if (++tested>15000 || loss>=(best?.loss??Infinity)) return;
    if (revenue+s.gold>=card.cost) {
      const remaining=(n,i)=>!sold.some(x=>x.i===i);
      const bench=s.bench.filter(remaining);
      const field=s.field.filter((n,i)=>remaining(n,i+s.bench.length));
      if (pair) {
        field.splice(0,field.length,...field.filter(n=>n!==card.name),card.name);
        const j=bench.indexOf(card.name);
        if(j>=0)bench.splice(j,1);
      } else bench.push(card.name);

      function consider(line,reserve){
        if (line.length>s.limit || reserve.length>s.capacity || !s.lock.every(n=>line.includes(n)))return;
        const result=rate(line,reserve);
        if(current.active.some(k=>!result.active.includes(k))||current.high.some(k=>!result.high.includes(k)))return;
        const onField=line.includes(card.name);
        if(fieldSale && !onField)return;
        if(fieldSale && result.score<current.score-1)return;
        const rank=loss+Math.max(0,current.score-result.score)+(onField?0:.25);
        if(rank>=(best?.loss??Infinity))return;
        best={loss:rank, onField, sold:sold.slice(),balance:s.gold+revenue-card.cost,
          replacement:fieldSale && pair ? line.find(n=>!field.includes(n)) : null};
      }
      if (!fieldSale || pair)consider(field,bench);
      if(field.length<s.limit){
        bench.forEach((n,i)=>{
          if(!pair && n!==card.name)return;
          consider(field.concat(n),bench.filter((_,j)=>i!==j));
        });
      }
      return;
    }
    for(let j=start;j<assets.length;j++){
      const x=assets[j], deployed=x.i>=s.bench.length;
      if(deployed && (fieldSale || pair))continue;
      sold.push(x);
      visit(j+1,revenue+x.value,loss+1+o[x.name][0]*.3+(deployed?3:0)+
        Number(o[x.name][1].some(t=>s.targets.includes(t)))*2,fieldSale||deployed);
      sold.pop();
    }
  }
  visit(0,0,0,false);
  return best;
}
