// Capture one frame only. The browser owns the native window picker.
export async function captureFrame() {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { displaySurface: "window" },
    audio: false,
    selfBrowserSurface: "exclude",
  });
  const video = document.createElement("video");
  let timer;
  try {
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await Promise.race([
      video.play(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), 7000);
      }),
    ]);
    if (!video.videoWidth) throw Error("no frame");
    const c = document.createElement("canvas");
    c.width = video.videoWidth;
    c.height = video.videoHeight;
    c.getContext("2d").drawImage(video, 0, 0);
    return await new Promise((resolve, reject) =>
      c.toBlob((b) => (b ? resolve(b) : reject(Error("no frame")))),
    );
  } finally {
    clearTimeout(timer);
    stream.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  }
}
