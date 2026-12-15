import type { Resize } from "@couldya/protocol";

// Crop in source coordinates so a very narrow crop never needs a giant canvas.
export function imageLayout(w: number, h: number, resize?: Resize) {
  const whole = { sx: 0, sy: 0, sw: w, sh: h };
  if (!resize)
    return { ...whole, width: w, height: h, dx: 0, dy: 0, dw: w, dh: h };
  const { width, height } = resize;
  if (resize.mode === "crop") {
    const sw = Math.min(w, (h * width) / height);
    const sh = Math.min(h, (w * height) / width);
    return {
      sx: ((w - sw) * resize.x) / 100,
      sy: ((h - sh) * resize.y) / 100,
      sw,
      sh,
      width,
      height,
      dx: 0,
      dy: 0,
      dw: width,
      dh: height,
    };
  }
  const scale = Math.min(
    width / w,
    height / h,
    resize.mode === "fit" ? 1 : Infinity,
  );
  const dw = Math.max(1, Math.round(w * scale));
  const dh = Math.max(1, Math.round(h * scale));
  if (resize.mode === "fit")
    return { ...whole, width: dw, height: dh, dx: 0, dy: 0, dw, dh };
  return {
    ...whole,
    width,
    height,
    dx: Math.floor((width - dw) / 2),
    dy: Math.floor((height - dh) / 2),
    dw,
    dh,
  };
}
