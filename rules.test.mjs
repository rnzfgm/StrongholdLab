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
