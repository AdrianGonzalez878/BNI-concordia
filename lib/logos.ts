import type { Logo, Negocio } from "@/lib/types";

export let TIT =
  '"Avenir Next Condensed","Bahnschrift","Roboto Condensed","Arial Narrow",sans-serif';

export function setFuenteTitular(fuente: string) {
  if (fuente) TIT = fuente;
}

function cargarImagen(src: string) {
  return new Promise<HTMLImageElement>((si, no) => {
    const i = new Image();
    i.onload = () => si(i);
    i.onerror = no;
    i.src = src;
  });
}

export async function leerLogo(archivo: File): Promise<Logo> {
  const url = URL.createObjectURL(archivo);
  try {
    const img = await cargarImagen(url);
    const w0 = img.naturalWidth || 400;
    const h0 = img.naturalHeight || 400;
    const esc = Math.min(archivo.type.includes("svg") ? 99 : 1, 420 / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * esc));
    const h = Math.max(1, Math.round(h0 * esc));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const x = c.getContext("2d", { willReadFrequently: true })!;
    x.imageSmoothingQuality = "high";
    x.drawImage(img, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data;
    const px = (a: number, b: number) => {
      const i = (b * w + a) * 4;
      return [d[i], d[i + 1], d[i + 2], d[i + 3]];
    };
    const m = Math.min(2, w - 1, h - 1);
    const esq = [px(m, m), px(w - 1 - m, m), px(m, h - 1 - m), px(w - 1 - m, h - 1 - m)];
    const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const prom = [0, 1, 2].map((i) => esq.reduce((s, p) => s + p[i], 0) / 4);
    const transp = esq.some((p) => p[3] < 40);
    const liso = !transp && esq.every((p) => dist(p, prom) < 34);
    let fondo = "#FFFFFF";
    let modo: Logo["modo"] = "contener";
    let vacio: ((i: number) => boolean) | null = null;
    if (transp) vacio = (i) => d[i + 3] < 26;
    else if (liso) {
      fondo = "#" + prom.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
      vacio = (i) => Math.hypot(d[i] - prom[0], d[i + 1] - prom[1], d[i + 2] - prom[2]) < 36;
    } else modo = "cubrir";
    let x0 = 0,
      y0 = 0,
      x1 = w - 1,
      y1 = h - 1,
      rad = Math.hypot(w, h) / 2;
    if (vacio) {
      let a = w,
        b = h,
        e = -1,
        f = -1,
        luz = 0,
        peso = 0;
      for (let j = 0, i = 0; j < h; j++)
        for (let k = 0; k < w; k++, i += 4)
          if (!vacio(i)) {
            if (k < a) a = k;
            if (k > e) e = k;
            if (j < b) b = j;
            if (j > f) f = j;
            luz += 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
            peso++;
          }
      if (peso) {
        x0 = a;
        x1 = e;
        y0 = b;
        y1 = f;
        if (transp && luz / peso > 205) fondo = "#24262C";
        const cx = (a + e) / 2,
          cy = (b + f) / 2;
        rad = 1;
        for (let j = b; j <= f; j++)
          for (let k = a; k <= e; k++)
            if (!vacio((j * w + k) * 4)) {
              const r = Math.hypot(k - cx, j - cy);
              if (r > rad) rad = r;
            }
      }
    }
    const s = document.createElement("canvas");
    s.width = x1 - x0 + 1;
    s.height = y1 - y0 + 1;
    s.getContext("2d")!.drawImage(c, -x0, -y0);
    let src = s.toDataURL("image/webp", 0.9);
    if (!src.startsWith("data:image/webp"))
      src = transp ? s.toDataURL("image/png") : s.toDataURL("image/jpeg", 0.9);
    return { src, w: s.width, h: s.height, rad, modo, fondo };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const imagenes = new Map<string, Promise<HTMLImageElement | null>>();

export async function imagenDe(n: Pick<Negocio, "logo">) {
  if (!n.logo) return null;
  if (!imagenes.has(n.logo.src))
    imagenes.set(n.logo.src, cargarImagen(n.logo.src).catch(() => null));
  return imagenes.get(n.logo.src)!;
}

export function iniciales(nombre: string) {
  const p = nombre
    .split(/[\s.&\-]+/)
    .filter((t) => t && !/^(de|del|la|las|el|los|y|e|en|para|sa|cv)$/i.test(t));
  const q = p.length ? p : [nombre];
  return ((q[0] || "?")[0] + (q[1] ? q[1][0] : "")).toUpperCase();
}

export async function pintarBola(
  n: Pick<Negocio, "nombre" | "logo" | "color" | "zoom">,
  tam: number,
) {
  const img = await imagenDe(n);
  const c = document.createElement("canvas");
  c.width = tam;
  c.height = tam;
  const x = c.getContext("2d")!;
  const R = tam / 2,
    Ri = R * 0.89;
  x.imageSmoothingQuality = "high";
  x.fillStyle = "#fff";
  x.beginPath();
  x.arc(R, R, R, 0, 7);
  x.fill();
  x.fillStyle = n.color;
  x.beginPath();
  x.arc(R, R, R * 0.965, 0, 7);
  x.fill();
  x.save();
  x.beginPath();
  x.arc(R, R, Ri, 0, 7);
  x.clip();
  if (img && n.logo) {
    const l = n.logo;
    const e =
      (l.modo === "cubrir" ? Ri / (Math.min(l.w, l.h) / 2) : (Ri * 0.95) / l.rad) * (n.zoom || 1);
    x.fillStyle = l.fondo;
    x.fillRect(0, 0, tam, tam);
    x.drawImage(img, R - (l.w * e) / 2, R - (l.h * e) / 2, l.w * e, l.h * e);
  } else {
    x.fillStyle = "#fff";
    x.fillRect(0, 0, tam, tam);
    x.fillStyle = n.color;
    x.font = `800 ${R * 0.95}px ${TIT}`;
    x.textAlign = "center";
    x.textBaseline = "alphabetic";
    const t = iniciales(n.nombre);
    const mm = x.measureText(t);
    x.fillText(t, R, R + (mm.actualBoundingBoxAscent - mm.actualBoundingBoxDescent) / 2);
  }
  x.restore();
  return c;
}

export function pintarBrillo(tam: number) {
  const c = document.createElement("canvas");
  c.width = tam;
  c.height = tam;
  const x = c.getContext("2d")!;
  const R = tam / 2;
  x.beginPath();
  x.arc(R, R, R, 0, 7);
  x.clip();
  let g = x.createRadialGradient(R * 0.72, R * 0.6, R * 0.5, R, R, R * 1.02);
  g.addColorStop(0, "#0000");
  g.addColorStop(0.72, "#00000008");
  g.addColorStop(1, "#0000004d");
  x.fillStyle = g;
  x.fillRect(0, 0, tam, tam);
  g = x.createRadialGradient(R * 0.62, R * 0.34, 0, R * 0.62, R * 0.34, R * 0.5);
  g.addColorStop(0, "#ffffffb0");
  g.addColorStop(1, "#fff0");
  x.fillStyle = g;
  x.fillRect(0, 0, tam, tam);
  return c;
}

const cacheUrl = new Map<string, Promise<string>>();

function claveBola(
  n: Pick<Negocio, "nombre" | "logo" | "color" | "zoom">,
  tam: number,
) {
  const l = n.logo;
  return [
    n.nombre,
    n.color,
    n.zoom || 1,
    tam,
    l?.src || "",
    l?.fondo || "",
    l?.modo || "",
    l?.rad || "",
  ].join("|");
}

export async function urlBola(
  n: Pick<Negocio, "nombre" | "logo" | "color" | "zoom">,
  tam = 240,
) {
  const clave = claveBola(n, tam);
  if (!cacheUrl.has(clave)) {
    cacheUrl.set(
      clave,
      (async () => {
        const c = await pintarBola(n, tam);
        c.getContext("2d")!.drawImage(pintarBrillo(tam), 0, 0);
        return c.toDataURL();
      })(),
    );
  }
  return cacheUrl.get(clave)!;
}

export function invalidarBolas() {
  cacheUrl.clear();
}
