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
