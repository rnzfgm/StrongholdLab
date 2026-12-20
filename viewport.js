// A landscape phone recording may include black margins and desktop chrome.
export function viewport(img) {
  const w = img.naturalWidth || img.width,
    h = img.naturalHeight || img.height;
  const c = document.createElement("canvas"),
    g = c.getContext("2d", { willReadFrequently: true });
  c.width = 1000;
  c.height = 500;
  g.drawImage(img, 0, 0, 1000, 500);
  const a = g.getImageData(0, 0, 1000, 500).data;
  function blank(x) {
    let n = 0;
    for (let y = 40; y < 420; y += 5) {
      const i = 4 * (1000 * y + x);
      if (a[i] + a[i + 1] + a[i + 2] > 48) n++;
    }
    return n < 6;
  }
  let l = 0,
    r = 999;
  while (l < 210 && blank(l)) l++;
  while (r > 789 && blank(r)) r--;
  if (l < 5 || r > 994 || Math.abs(l + r - 999) > 30) {
    l = 0;
    r = 999;
  }
  let top = 0,
    bottom = 500;
  for (let y = 1; y < 30; y++) {
    let bright = 0,
      total = 0;
    for (let x = l + 50; x < r - 50; x += 4) {
      const i = (1000 * y + x) * 4;
      total++;
      if (a[i] + a[i + 1] + a[i + 2] > 675) bright++;
    }
    if (bright < total * 0.8) break;
    top = y + 1;
  }
  if (top > 3) {
    // Desktop taskbar has a long neutral dark strip below a colourful shop.
    for (let y = 498; y > 471; y--) {
      let neutral = 0,
        total = 0;
      for (let x = l + 20; x < r - 20; x += 3) {
        const i = (1000 * y + x) * 4;
        total++;
        if (
          Math.max(a[i], a[i + 1], a[i + 2]) -
            Math.min(a[i], a[i + 1], a[i + 2]) <
          9
        )
          neutral++;
      }
      if (neutral < total * 0.5) continue;
      if (neutral > total * 0.85) {
        bottom = y;
        break;
      }
    }
  } else top = 0;
  // Some recordings have bars above and below the game. Require two
  // continuous black strips so dark scenery alone cannot move the viewport.
  if (!top && h >= 720) {
    const blackRow = y => {
      let lit = 0;
      for(let x=l+6;x<r-6;x+=5) {
        const i=(y*1000+x)*4;
        if(a[i]+a[i+1]+a[i+2]>42 && ++lit>3)return false;
      }
      return true;
    };
    let t=0,b=500;
    while(t<90 && blackRow(t)) t++;
    while(b>410 && blackRow(b-1)) b--;
    if(t>=5 && b<=495 && Math.abs(t-(500-b))<=10 && t<90 && b>410){
      top=t;
      bottom=b;
    }
  }
  const width = (w * (r - l + 1)) / 1000,
    height = (h * (bottom - top)) / 500;
  if (width / height < 1.5 || width / height > 2.45 || (!l && !top)) return img;
  const out = document.createElement("canvas");
  out.width = Math.round(width);
  out.height = Math.round(height);
  out
    .getContext("2d")
    .drawImage(
      img,
      (w * l) / 1000,
      (h * top) / 500,
      width,
      height,
      0,
      0,
      out.width,
      out.height,
    );
  return out;
}
