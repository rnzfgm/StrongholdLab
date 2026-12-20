import { identify } from "./vision.js";
self.onmessage = ({ data }) =>
  self.postMessage(identify(data.spots, data.known, data.layers));
