import { Motor } from "@/lib/motor";
import {
  COLORES,
  ESTADO_VACIO,
  type Estado,
  type Largo,
} from "@/lib/types";

const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const Guarda = {
  bd: null as IDBDatabase | null,
  abrir() {
    return new Promise<void>((si, no) => {
      const q = indexedDB.open("tombola-bni", 1);
      q.onupgradeneeded = () => q.result.createObjectStore("datos");
      q.onsuccess = () => {
        this.bd = q.result;
        si();
      };
      q.onerror = () => no(q.error);
    });
  },
  leer() {
    return new Promise<Estado | undefined>((si, no) => {
      const q = this.bd!.transaction("datos").objectStore("datos").get("estado");
      q.onsuccess = () => si(q.result);
      q.onerror = () => no(q.error);
    });
  },
  escribir(v: Estado) {
    return new Promise<void>((si, no) => {
      const t = this.bd!.transaction("datos", "readwrite");
      t.objectStore("datos").put(v, "estado");
      t.oncomplete = () => si();
      t.onerror = t.onabort = () => no(t.error);
    });
  },
};

export function revisar(e: Partial<Estado> | Record<string, unknown>): Estado {
  const txt = (s: unknown, n: number) => String(s ?? "").slice(0, n);
  const img = (s: unknown) =>
    typeof s === "string" && /^data:image\/(png|webp|jpeg);base64,/.test(s) ? s : null;
  const col = (s: unknown, d: string) =>
    typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s) ? s : d;
  const num = (v: unknown, a: number, b: number, d: number) =>
    Number.isFinite(Number(v)) ? Math.min(b, Math.max(a, Number(v))) : d;

  const negocios = Array.isArray(e.negocios) ? e.negocios : [];
  const ganadores = Array.isArray(e.ganadores) ? e.ganadores : [];
  const largo = (Motor.LARGOS as Record<string, number>)[String(e.largo)]
    ? (e.largo as Largo)
    : "media";

  return {
    premio: txt(e.premio, 80),
    largo,
    sacar: e.sacar !== false,
    negocios: negocios.map((n: Record<string, unknown>, i: number) => {
      const logo = n.logo as Record<string, unknown> | null;
      const src = logo ? img(logo.src) : null;
      return {
        id: txt(n.id || nuevoId(), 40),
        nombre: txt(n.nombre, 60) || "Negocio",
        zoom: num(n.zoom, 0.5, 2, 1),
        boletos: Math.round(num(n.boletos, 1, 20, 1)),
        activo: n.activo !== false,
        color: col(n.color, COLORES[i % COLORES.length]),
        logo: src
          ? {
              src,
              w: num(logo!.w, 1, 2000, 100),
              h: num(logo!.h, 1, 2000, 100),
              rad: num(logo!.rad, 1, 2000, 70),
              modo: logo!.modo === "cubrir" ? "cubrir" : "contener",
              fondo: col(logo!.fondo, "#FFFFFF"),
            }
          : null,
      };
    }),
    ganadores: ganadores.map((g: Record<string, unknown>) => ({
      negocio: txt(g.negocio, 40),
      nombre: txt(g.nombre, 60),
      premio: txt(g.premio, 80),
      fecha: num(g.fecha, 0, 9e15, Date.now()),
      bola: img(g.bola) || "",
    })),
  };
}

export function estadoInicial(): Estado {
  return { ...ESTADO_VACIO, negocios: [], ganadores: [] };
}

export { nuevoId };
