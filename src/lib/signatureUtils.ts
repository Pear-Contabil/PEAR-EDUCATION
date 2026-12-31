export const PEAR_OFFICIAL_SIGNATURE_URL = '/assets/aistudio/download_afb585b2.webp';
export const PEAR_DEFAULT_SIGNATURE_TEXT = 'C. Borges';
export const PEAR_DEFAULT_SIGNATURE_ROLE = 'Direção Executiva — PEAR BRASIL';

export interface RenderedSignatureImage {
  dataUrl: string;
  aspectRatio: number; // width / height
}

let cachedOfficialSig: RenderedSignatureImage | null = null;

/**
 * Loads the official PEAR. EDUCATION / PEAR BRASIL signature (.webp),
 * trims empty margins around the dark ink strokes, converts light background
 * pixels to transparent, and returns a crisp PNG data URL safe for jsPDF.
 */
export async function loadOfficialSignaturePng(): Promise<RenderedSignatureImage | null> {
  if (cachedOfficialSig) return cachedOfficialSig;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(null);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, w, h);
        const data = imgData.data;

        let minX = w;
        let minY = h;
        let maxX = 0;
        let maxY = 0;
        let foundInk = false;

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const idx = (y * w + x) * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const a = data[idx + 3];
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;

            if (a > 20 && lum < 210) {
              foundInk = true;
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
              // Crisp dark ink
              data[idx] = 15;
              data[idx + 1] = 23;
              data[idx + 2] = 42;
              data[idx + 3] = Math.min(255, Math.round((255 - lum) * 1.45));
            } else {
              // Transparent background
              data[idx + 3] = 0;
            }
          }
        }

        if (!foundInk) {
          resolve(null);
          return;
        }

        ctx.putImageData(imgData, 0, 0);

        const pad = 8;
        const cx = Math.max(0, minX - pad);
        const cy = Math.max(0, minY - pad);
        const cw = Math.min(w - cx, maxX - minX + pad * 2);
        const ch = Math.min(h - cy, maxY - minY + pad * 2);

        const out = document.createElement('canvas');
        out.width = cw;
        out.height = ch;
        const octx = out.getContext('2d');
        if (!octx) {
          resolve(null);
          return;
        }
        octx.drawImage(canvas, cx, cy, cw, ch, 0, 0, cw, ch);
        cachedOfficialSig = {
          dataUrl: out.toDataURL('image/png'),
          aspectRatio: cw / Math.max(1, ch),
        };
        resolve(cachedOfficialSig);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = PEAR_OFFICIAL_SIGNATURE_URL;
  });
}

/**
 * Renders a manually typed signature name in a handwritten cursive style
 * onto a transparent PNG data URL for crisp jsPDF embedding.
 */
export async function renderTypedSignaturePng(text: string): Promise<RenderedSignatureImage | null> {
  const clean = (text || '').trim();
  if (!clean) return null;

  try {
    if (document.fonts && document.fonts.load) {
      await document.fonts.load('700 72px "Dancing Script"').catch(() => undefined);
    }
  } catch {
    // ignore font loading fallback
  }

  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 220;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let fontSize = 108;
  ctx.font = `700 ${fontSize}px "Dancing Script", "Brush Script MT", Georgia, serif`;
  let measured = ctx.measureText(clean).width;
  while (measured > 780 && fontSize > 42) {
    fontSize -= 6;
    ctx.font = `700 ${fontSize}px "Dancing Script", "Brush Script MT", Georgia, serif`;
    measured = ctx.measureText(clean).width;
  }

  ctx.fillText(clean, canvas.width / 2, canvas.height / 2);

  // Trim horizontally around text
  const cw = Math.min(canvas.width, Math.max(240, Math.ceil(measured + 80)));
  const ch = 180;
  const out = document.createElement('canvas');
  out.width = cw;
  out.height = ch;
  const octx = out.getContext('2d');
  if (!octx) return null;
  octx.drawImage(canvas, (canvas.width - cw) / 2, (canvas.height - ch) / 2, cw, ch, 0, 0, cw, ch);

  return {
    dataUrl: out.toDataURL('image/png'),
    aspectRatio: cw / ch,
  };
}
