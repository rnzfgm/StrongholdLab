import { solve, evaluateOwned } from "./engine.js";
import { equipment } from "./equipment.js";
import { decide } from "./operations.js";
self.onmessage = ({data}) => {
  const result = solve(data);
  if (result.plans[0]?.buy.length)
    result.withoutBuying = evaluateOwned(data);
  const confirmed = {...data,...data.confirmed};
  result.gear = equipment(confirmed, result.current.active);
  result.advice = decide(data,result,data.uncertain);
  if (result.advice.kind==="buy") {
    const sold = result.advice.sold || result.plans[0].sell;
    if (sold.length) {
      const field=confirmed.field.filter(n=>!sold.includes(n));
      const bench=confirmed.bench.filter(n=>!sold.includes(n));
      result.gear=equipment({...confirmed,field,bench},result.current.active);
    }
  }
  self.postMessage(result);
};
