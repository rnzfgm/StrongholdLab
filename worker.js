import { solve, evaluateOwned } from "./engine.js";
import { decide } from "./operations.js";
self.onmessage = ({data}) => {
  const result = solve(data);
  if (result.plans[0]?.buy.length)
    result.withoutBuying = evaluateOwned(data);
  result.advice = decide(data,result,data.uncertain);
  self.postMessage(result);
};
