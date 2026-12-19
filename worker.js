import { solve } from "./engine.js";
self.onmessage = (e) => self.postMessage(solve(e.data));
