import { identify } from "./vision.js";
self.onmessage = ({data}) => {
  if (data.prepare) {
    // Populate the bounded template cache while OCR reads the shop.
    // Never reuse a prior decision, layer count or player correction.
    identify(data.spots, []);
    return;
  }
  self.postMessage(identify(data.spots, data.known, data.layers));
};
