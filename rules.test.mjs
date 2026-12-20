import { solve, evaluate, price, tiers } from "./engine.js";
import assert from "node:assert/strict";
const five = ["拜松", "截云", "风絮", "诗怀雅", "余"];
const s = {
  field: [...five, "角峰"],
  bench: ["杰克"],
  gold: 2,
  shop: [{ name: "仇白", cost: 3 }],
  limit: 6,
  capacity: 9,
  elite: [],
  lock: [],
  layers: {},
  targets: ["炎"],
};
const best = (x) => solve({ ...s, ...x }).plans[0];
const six = best({});
assert.deepEqual(six.high, ["炎"]);
assert.deepEqual(six.sell, ["杰克"]);
assert.equal(six.balance, 0);
assert.equal(best({ keep: ["杰克", "角峰"] }).sell.length, 0);
assert.equal(best({ allowSales: false }).sell.length, 0);
assert.equal(best({ gold: 3 }).sell.length, 0);
assert.equal(best({ gold: 1, bench: ["铸铁"] }).revenue, 2);
assert.equal(best({ gold: 1, prices: { 杰克: 3 } }).balance, 1);
assert.equal(
  best({ gold: 1, field: five.concat("角峰", "杰克"), bench: [], limit: 7 })
    .sell.length,
  2,
);
assert.equal(best({ gold: 4, capacity: 1 }).sell.length, 1);
assert(!best({ lock: ["角峰"] }).high.includes("炎"));
assert.equal(price({ ...s, elite: ["温蒂"] }, "温蒂"), 6);
assert.equal(evaluate(five.concat("余"), [], s).high.length, 0);
assert.equal(evaluate(five, ["仇白"], s).high.length, 0);
assert(evaluate(["截云", "拜松", "魔王"], [], s).active.includes("炎"));
assert(!evaluate(["截云", "拜松"], [], s).active.includes("炎"));
assert(evaluate(["雪猎", "灰喉", "截云"], [], s).high.includes("精准"));
assert(evaluate(["空弦"], ["渡桥"], s).active.includes("远见"));
assert.equal(Object.values(tiers).filter((t) => t.high).length, 17);
console.log(
  "OK: funding, protected units, capacity, tiers, duplicate operators, reserve",
);

const pair = {
  field: ["空弦", "截云"], bench: ["空弦", "杰克"], limit: 2,
  shop: [{name:"空弦",cost:3}], targets:[], gold:2,
};
const promoted=best(pair);
assert.deepEqual(promoted.sell,["杰克"]);
assert.deepEqual(promoted.buy,["空弦"]);
assert.equal(promoted.balance,0);
assert.deepEqual(promoted.promotions[0].links,["精准"]);
assert.equal(promoted.field.concat(promoted.bench).filter(n=>n==="空弦").length,1);
assert.deepEqual(best({...pair,keep:["杰克"]}).buy,[]);
assert.deepEqual(best({...pair,gold:3,elite:["空弦"]}).buy,[]);
assert.deepEqual(best({...pair,gold:3,field:["截云"],bench:["空弦","空弦"]}).buy,[]);
assert.deepEqual(best({...pair,gold:3,field:["空弦"]}).buy,[]);
assert.equal(best({...pair,gold:3,field:["空弦","空弦","截云"],bench:[],limit:3}).field.length,2);
assert(best({...pair,gold:3,elite:["截云"]}).active.includes("绝技"));
assert.deepEqual(best({...pair,gold:null}).buy,[]);
const double=best({...pair,gold:6,bench:["截云","空弦"],shop:[...pair.shop,{name:"截云",cost:3}]});
assert.equal(double.promotions.length,2);
assert.equal(double.balance,0);
assert.equal(double.bench.length,0);
import {snapshot} from "./snapshots.js";
const start={...s, round:5,past:[]};
const next=snapshot(start,{round:5,gold:1,shop:pair.shop,layers:{炎:15}});
assert.equal(next.index,2);
assert.equal(next.observations[0].shop[0].name,"仇白");
assert.equal(next.shop.length,1);
assert.equal(next.past.length,0);
const third=snapshot({...start,...next},{round:5,gold:0,shop:[],layers:{炎:15}});
assert.equal(third.index,3);
assert.equal(third.observations.length,2);
const jump=snapshot({...start,...third},{round:8,gold:7,shop:[],layers:{}});
assert.equal(jump.past.length,1);
assert.equal(jump.past[0].gold,0);
assert.equal(jump.index,1);
assert.equal(jump.observations.length,0);
console.log("OK: promotion, financing, same-round shop snapshots and skipped rounds");
import {decide,readControls} from "./operations.js";
assert.deepEqual(readControls(["FREE x2","","解冻","刷新"]),{refreshes:2,refreshPrice:null,frozen:true});
assert.deepEqual(readControls(["","1","冻结","刷新"]),{refreshes:0,refreshPrice:1,frozen:false});
assert.equal(readControls(["","1","",""] ).refreshPrice,null);
const ops = { ...s,field:["空弦","截云"],bench:[],limit:2,shop:[{name:"杰克",cost:2}],
  lock:["截云","空弦"],targets:["精准"],gold:5,upgrade:10,refreshes:0,refreshPrice:1,
  allowSales:false,frozen:false,layers:{},mode:"综合" };
const advice = patch=>{
  const state={...ops,...patch};
  return decide(state,solve(state));
};
assert.equal(advice({}).kind,"roll");
assert.equal(advice({}).balance,4);
assert.equal(advice({refreshes:1}).balance,5);
assert.equal(advice({gold:1,shop:[{name:"雪猎",cost:3}]}).kind,"freeze");
assert.equal(advice({gold:1,shop:[{name:"雪猎",cost:3}],frozen:true}).title,"保持冻结 · 留 雪猎");
assert.equal(advice({gold:1,upgrade:0}).kind,"upgrade");
assert.equal(advice({upgrade:2,refreshes:1}).balance,3);
assert.equal(advice({upgrade:6}).kind,"hold");
assert.equal(advice({upgrade:2,maxLevel:true}).kind,"roll");
assert.equal(advice({frozen:true}).kind,"hold");
assert.equal(advice({refreshes:null}).kind,"check");
assert.equal(advice({shop:[{name:"",cost:3}]}).kind,"check");
assert.equal(advice({gold:null}).kind,"check");
assert.equal(advice({...pair,gold:3,refreshes:1}).kind,"buy");
assert.equal(advice({...s,refreshes:1,allowSales:true}).kind,"buy");
console.log("OK: reroll, freeze, upgrade, reserve and buy priorities");
import { equipment } from "./equipment.js";
import { fundKeyCard } from "./engine.js";
const loadout={...ops, gear:["精准狙击镜","随身身份牌"], bench:["拜松"],shop:[{name:"坚守盾牌",cost:1}]};
const fits=equipment(loadout,["精准"]);
assert.equal(fits.find(g=>g.name==="精准狙击镜").target,"空弦");
assert.equal(fits.find(g=>g.name==="坚守盾牌").target,"拜松");
assert.equal(fits.find(g=>g.name==="坚守盾牌").bench,true);
assert.equal(equipment({...ops,gear:["动能单手弩","动能加速器"]},[])[0].combo,"动能轰击弩");
assert.equal(equipment({...ops,gear:["信标"]},[])[0].target,undefined);
assert.equal(equipment({...ops,gear:["护盾无人机"]},[])[0].target,undefined);
const keyCard={name:"雪猎",cost:3};
const ready={...ops,allowSales:true,bench:["杰克"],gold:2,shop:[keyCard]};
const saveCard=advice(ready);
assert.equal(saveCard.kind,"buy");
assert.match(saveCard.reason,/待机的杰克/);
assert.equal(saveCard.balance,0);
assert.equal(advice({...ready,keep:["杰克"]}).kind,"freeze");
assert.equal(advice({...ready,allowSales:false}).kind,"freeze");
const replace={...ready,field:[...ready.field,"杰克"],limit:3,bench:[]};
const exchange=fundKeyCard(replace,keyCard,evaluate(replace.field,[],replace));
assert.equal(exchange.sold[0].zone,"战场");
assert.equal(exchange.onField,true);
assert.equal(fundKeyCard({...replace,uncertain:true},keyCard,evaluate(replace.field,[],replace)),undefined);
const store={...ops,shop:[{name:"精准狙击镜",cost:2}],gear:[]};
const shopPlan=solve(store);
shopPlan.gear=equipment(store,shopPlan.current.active);
assert.equal(decide(store,shopPlan).kind,"equip");
console.log("OK: item roles, combinations, sales from bench or field and freeze fallback");
