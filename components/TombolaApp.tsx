"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { dibujar, EST, lanzarConfeti } from "@/lib/dibujo";
import {
  invalidarBolas,
  leerLogo,
  pintarBola,
  pintarBrillo,
  setFuenteTitular,
  urlBola,
} from "@/lib/logos";
import { Motor } from "@/lib/motor";
import { Son } from "@/lib/sound";
import { completarNegociosBni } from "@/lib/negocios-bni";
import { Guarda, estadoInicial, nuevoId, revisar } from "@/lib/storage";
import {
  COLORES,
  ESTADO_VACIO,
  TOPE,
  type Estado,
  type Ganador,
  type Largo,
  type Logo,
  type Negocio,
} from "@/lib/types";

type Aviso = { texto: string; accion?: [string, () => void] } | null;
type Vista = "registro" | "carrera";
type Lugar = { i: number; puesto: number; nombre: string; bola: string };
type Sim = {
  t: number;
  tAbre: number;
  lider: { x: number; y: number };
  llegadas: Array<{ i: number; x: number; y: number }>;
  bolas: Array<{ i: number; x: number; y: number; fuera: boolean; fin: number }>;
  pista: {
    col: Array<{ y0: number; y1: number; est?: unknown }>;
    tramos: Array<{ y0: number; y1: number; color: string }>;
    final: { y: number; meta: number };
  };
  paso: () => void;
  abrir: () => void;
  eventos: Array<{ tipo: string; x: number; y: number; v: number }>;
};
type Partida = {
  sim: Sim;
  orden: Negocio[];
  dib: Map<Negocio, { c: HTMLCanvasElement; u: string }>;
  demo: boolean;
  fase: "mezcla" | "cuenta" | "carrera" | "fin";
  cam: { x: number; y: number; z: number };
  esc: number;
  acum: number;
  ult: number;
  ondas: Array<{ x: number; y: number; t: number }>;
  brillo: HTMLCanvasElement;
  tLista: number;
  relojes: number[];
  gano: { i: number; x: number; y: number } | null;
  ordenFinal: number[];
  cerrado: boolean;
};

const DEMO = [
  "Café Alameda",
  "Taller Norte",
  "Dental Sonríe",
  "Flores Lupita",
  "Arquitectura Vega",
  "Seguros Roble",
  "Panadería Trigo",
  "Óptica Clara",
  "Imprenta Rápida",
  "Viajes Brújula",
  "Contadores Ruiz",
  "Gimnasio Fuerte",
  "Muebles Cedro",
  "Pastelería Nube",
];

const normal = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");

function BolaImg({
  negocio,
  tam = 240,
  className,
}: {
  negocio: Pick<Negocio, "nombre" | "logo" | "color" | "zoom">;
  tam?: number;
  className?: string;
}) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let vivo = true;
    urlBola(negocio, tam).then((u) => {
      if (vivo) setSrc(u);
    });
    return () => {
      vivo = false;
    };
  }, [negocio, tam, negocio.nombre, negocio.color, negocio.zoom, negocio.logo]);
  return src ? <img className={className} src={src} alt="" /> : null;
}

export default function TombolaApp() {
  const [estado, setEstado] = useState<Estado>(ESTADO_VACIO);
  const [vista, setVista] = useState<Vista>("registro");
  const [aviso, setAviso] = useState<Aviso>(null);
  const [nombreAlta, setNombreAlta] = useState("");
  const [logoAlta, setLogoAlta] = useState<Logo | null>(null);
  const [logoAltaUrl, setLogoAltaUrl] = useState("");
  const [recienId, setRecienId] = useState<string | null>(null);
  const [huecos, setHuecos] = useState(0);
  const [sueltaCharola, setSueltaCharola] = useState(false);
  const [sueltaId, setSueltaId] = useState<string | null>(null);
  const [editorId, setEditorId] = useState<string | null>(null);
  const [editorNombre, setEditorNombre] = useState("");
  const [editorBola, setEditorBola] = useState("");
  const [sonido, setSonido] = useState(true);
  const [pantalla, setPantalla] = useState(false);
  const [carreraDemo, setCarreraDemo] = useState(false);
  const [carreraPremio, setCarreraPremio] = useState("");
  const [conteo, setConteo] = useState("");
  const [fase, setFase] = useState<"mezcla" | "cuenta" | "carrera" | "fin">("mezcla");
  const [lugares, setLugares] = useState<Lugar[]>([]);
  const [avance, setAvance] = useState(0);
  const [salirBloqueado, setSalirBloqueado] = useState(false);
  const [ganador, setGanador] = useState<{
    nombre: string;
    bola: string;
    premio: string;
    demo: boolean;
    x: number;
    y: number;
    lugares: Array<{ puesto: number; nombre: string; bola: string }>;
  } | null>(null);

  const estadoRef = useRef(estado);
  const avisoTimer = useRef<number>(0);
  const avisoGuardado = useRef(false);
  const logoEnCamino = useRef<Promise<Logo> | null>(null);
  const archivoRef = useRef<HTMLInputElement>(null);
  const respaldoRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLDialogElement>(null);
  const charolaRef = useRef<HTMLUListElement>(null);
  const lienzoRef = useRef<HTMLCanvasElement>(null);
  const confetiRef = useRef<HTMLCanvasElement>(null);
  const archivoPedido = useRef<((f: File) => void) | null>(null);
  const J = useRef<Partida | null>(null);
  const vistaRef = useRef({ cw: 0, chh: 0, dpr: 1 });
  const quieto = useRef(false);
  const soltarRef = useRef<() => void>(() => {});
  const pantallaRef = useRef<() => void>(() => {});

  useEffect(() => {
    estadoRef.current = estado;
  }, [estado]);

  useEffect(() => {
    Son.si = sonido;
  }, [sonido]);

  const avisar = useCallback((texto: string, accion?: [string, () => void] | null, ms = 6000) => {
    setAviso({ texto, accion: accion || undefined });
    window.clearTimeout(avisoTimer.current);
    avisoTimer.current = window.setTimeout(() => setAviso(null), ms);
  }, []);

  const guardar = useCallback(async (siguiente: Estado) => {
    try {
      await Guarda.escribir(JSON.parse(JSON.stringify(siguiente)));
    } catch {
      if (!avisoGuardado.current) {
        avisoGuardado.current = true;
        avisar(
          "Este navegador no está guardando los cambios. Usa “Guardar respaldo” antes de cerrar.",
          null,
          12000,
        );
      }
    }
  }, [avisar]);

  const aplicar = useCallback(
    (siguiente: Estado | ((prev: Estado) => Estado), persistir = true) => {
      setEstado((prev) => {
        const next = typeof siguiente === "function" ? siguiente(prev) : siguiente;
        estadoRef.current = next;
        if (persistir) void guardar(next);
        return next;
      });
    },
    [guardar],
  );

  const activos = useMemo(() => estado.negocios.filter((n) => n.activo), [estado.negocios]);
  const boletos = useMemo(() => activos.reduce((s, n) => s + n.boletos, 0), [activos]);
  const editor = estado.negocios.find((n) => n.id === editorId) || null;
  const porNombre = (s: string, lista = estadoRef.current.negocios) =>
    lista.find((n) => normal(n.nombre) === normal(s));

  const pedirArchivo = (fn: (f: File) => void) => {
    archivoPedido.current = fn;
    if (archivoRef.current) {
      archivoRef.current.value = "";
      archivoRef.current.click();
    }
  };

  const crearNegocio = (nombre: string, logo: Logo | null, prev: Estado) => {
    const n: Negocio = {
      id: nuevoId(),
      nombre: nombre.trim().slice(0, 60),
      logo,
      zoom: 1,
      boletos: 1,
      activo: true,
      color: COLORES[prev.negocios.length % COLORES.length],
    };
    return n;
  };

  const ponerLogo = async (id: string, archivo: File) => {
    try {
      const logo = await leerLogo(archivo);
      invalidarBolas();
      aplicar((prev) => ({
        ...prev,
        negocios: prev.negocios.map((n) => (n.id === id ? { ...n, logo, zoom: 1 } : n)),
      }));
      return true;
    } catch {
      avisar(`No se pudo leer “${archivo.name}”. Usa una imagen PNG, JPG, SVG o WebP.`);
      return false;
    }
  };

  useEffect(() => {
    quieto.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fuente = getComputedStyle(document.documentElement).getPropertyValue("--font-titular").trim();
    if (fuente) setFuenteTitular(`${fuente},"Avenir Next Condensed","Arial Narrow",sans-serif`);
    (async () => {
      try {
        await Guarda.abrir();
        const v = await Guarda.leer();
        const actual = v ? revisar(v) : estadoInicial();
        const { estado: listo, cambio } = await completarNegociosBni(actual);
        aplicar(listo, cambio || !v);
      } catch {
        try {
          const { estado: listo } = await completarNegociosBni(estadoInicial());
          aplicar(listo, false);
        } catch {
          /* sin guardado: se avisa al primer cambio */
        }
      }
    })();
  }, [aplicar]);

  useEffect(() => {
    const medirHuecos = () => {
      const ul = charolaRef.current;
      if (!ul) return;
      const cols = getComputedStyle(ul).gridTemplateColumns.split(" ").filter(Boolean).length || 1;
      const hay = estado.negocios.length;
      const faltan = Math.max(hay ? 0 : cols * 3, Math.max(cols * 3, Math.ceil(hay / cols) * cols) - hay);
      setHuecos(faltan);
    };
    medirHuecos();
    window.addEventListener("resize", medirHuecos);
    return () => window.removeEventListener("resize", medirHuecos);
  }, [estado.negocios.length, vista]);

  useEffect(() => {
    if (!logoAlta) return;
    let vivo = true;
    urlBola(
      { nombre: "", logo: logoAlta, color: COLORES[estado.negocios.length % COLORES.length], zoom: 1 },
      160,
    ).then((u) => {
      if (vivo) setLogoAltaUrl(u);
    });
    return () => {
      vivo = false;
    };
  }, [logoAlta, estado.negocios.length]);

  useEffect(() => {
    if (!editor) return;
    let vivo = true;
    urlBola(editor, 400).then((u) => {
      if (vivo) setEditorBola(u);
    });
    return () => {
      vivo = false;
    };
  }, [editor]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!J.current || e.metaKey || e.ctrlKey) return;
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "BUTTON" || tag === "INPUT") return;
      if (e.key === " ") {
        e.preventDefault();
        soltarRef.current();
      }
      if (e.key === "f") pantallaRef.current();
    };
    const onFull = () => setPantalla(!!document.fullscreenElement);
    addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFull);
    return () => {
      removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFull);
    };
  }, []);

  useEffect(() => {
    const stop = (e: DragEvent) => e.preventDefault();
    addEventListener("dragover", stop);
    addEventListener("drop", stop);
    return () => {
      removeEventListener("dragover", stop);
      removeEventListener("drop", stop);
    };
  }, []);

  const pantallaCompleta = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else
      document.documentElement.requestFullscreen?.().catch(() =>
        avisar("Este navegador no permitió la pantalla completa."),
      );
  };

  const medir = () => {
    const lz = lienzoRef.current;
    if (!lz) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const cw = lz.clientWidth;
    const chh = lz.clientHeight;
    const w = Math.round(cw * dpr);
    const h = Math.round(chh * dpr);
    if (lz.width !== w || lz.height !== h) {
      lz.width = w;
      lz.height = h;
    }
    vistaRef.current = { cw, chh, dpr };
  };

  const pintarLugares = (j: Partida) => {
    const olAlto = 58;
    const panel = document.getElementById("lugares");
    const cab = Math.max(3, Math.min(10, Math.floor((panel?.clientHeight || 174) / olAlto)));
    const l =
      j.sim.tAbre < 0
        ? []
        : j.sim.bolas
            .slice()
            .sort((a, b) => (a.fin || 1e9) - (b.fin || 1e9) || b.y - a.y)
            .slice(0, cab);
    setLugares(
      l.map((b, i) => {
        const n = j.orden[b.i];
        return { i: b.i, puesto: i + 1, nombre: n.nombre, bola: j.dib.get(n)?.u || "" };
      }),
    );
  };

  const ganar = async (j: Partida) => {
    if (J.current !== j || !j.gano) return;
    const n = j.orden[j.gano.i];
    const premioActual = estadoRef.current.premio;
    if (!j.demo) {
      const bola = await urlBola(n, 110);
      aplicar((prev) => {
        const v = prev.negocios.find((o) => o.id === n.id);
        return {
          ...prev,
          premio: "",
          negocios: prev.negocios.map((o) =>
            prev.sacar && v && o.id === n.id ? { ...o, activo: false } : o,
          ),
          ganadores: [
            { negocio: n.id, nombre: n.nombre, premio: premioActual, fecha: Date.now(), bola },
            ...prev.ganadores,
          ],
        };
      });
    }
    const bola = await urlBola(n, 700);
    const lugaresFinal = [];
    for (let i = 0; i < j.ordenFinal.length; i++) {
      const negocio = j.orden[j.ordenFinal[i]];
      lugaresFinal.push({
        puesto: i + 1,
        nombre: negocio.nombre,
        bola: await urlBola(negocio, 110),
      });
    }
    const { cw, chh } = vistaRef.current;
    const k = cw / 2 + (j.gano!.x - j.cam.x) * (cw / 1270) * j.cam.z;
    setGanador({
      nombre: n.nombre,
      bola,
      premio: j.demo ? "En la demostración gana" : premioActual ? `Se lleva: ${premioActual}` : "Negocio ganador",
      demo: j.demo,
      x: Math.round(k),
      y: Math.round(chh / 2),
      lugares: lugaresFinal,
    });
    j.cerrado = true;
    if (!quieto.current && confetiRef.current) lanzarConfeti(confetiRef.current, () => J.current === j);
  };

  const cuadro = (j: Partida, t: number) => {
    const lz = lienzoRef.current;
    const cx = lz?.getContext("2d");
    if (!lz || !cx) return;
    const dt = j.ult ? Math.min(0.05, (t - j.ult) / 1000) : 0;
    j.ult = t;
    const sim = j.sim,
      F = sim.pista.final,
      lid = sim.lider;
    const lento =
      j.fase === "fin" ? 0.22 : j.fase === "carrera" && lid.y > F.meta - 170 && !quieto.current ? 0.32 : 1;
    j.esc += (lento - j.esc) * Math.min(1, dt * 12);
    j.acum += dt * j.esc;
    if (j.fase !== "fin") {
      while (j.acum >= Motor.DT) {
        sim.paso();
        j.acum -= Motor.DT;
        if (j.fase === "carrera" && sim.llegadas.length) {
          j.fase = "fin";
          j.gano = sim.llegadas[0];
          j.ordenFinal = [
            ...sim.llegadas.map((b) => b.i),
            ...sim.bolas
              .filter((b) => !b.fin)
              .sort((a, b) => b.y - a.y)
              .map((b) => b.i),
          ];
          setFase("fin");
          setSalirBloqueado(true);
          j.relojes.push(window.setTimeout(() => void ganar(j), quieto.current ? 200 : 900));
          Son.fanfarria();
          break;
        }
      }
    }
    for (const e of sim.eventos) {
      Son.golpe(e.tipo === "casco" || e.tipo === "pala" ? { ...e, v: e.v * 0.5 } : e);
      if (e.tipo === "rebote" || e.tipo === "maza") j.ondas.push({ x: e.x, y: e.y, t });
    }
    sim.eventos.length = 0;
    j.ondas = j.ondas.filter((o) => t - o.t < 350);
    if (lz.clientWidth !== vistaRef.current.cw || lz.clientHeight !== vistaRef.current.chh) medir();
    const { cw, chh } = vistaRef.current;
    const base = Math.max(Math.min(cw / 1270, chh / 800), Math.min(chh / 1250, cw / 780)),
      c = j.cam;
    let ty = Motor.TAMBOR.y + 20,
      tz = 1,
      tx = 600;
    const foco = j.gano || lid;
    if (sim.tAbre >= 0 && foco.y > Motor.TAMBOR.y + 200) {
      const alto = chh / base;
      let s = 0,
        k = 0;
      for (const b of sim.bolas)
        if (!b.fuera && foco.y - b.y < 600) {
          s += b.y;
          k++;
        }
      ty = Math.max(foco.y * 0.5 + (k ? s / k : foco.y) * 0.5 + alto * 0.06, foco.y - alto * 0.27);
      if (foco.y > F.y + 150) {
        tz = 1.45;
        ty = Math.min(foco.y + 40, F.meta + 20);
      }
      if (j.gano) {
        ty = F.meta - 10;
        tz = 1.6;
      }
    }
    if (cw / base < 1180)
      tx = Math.min(
        1200 - cw / base / 2 + 20,
        Math.max(cw / base / 2 - 20, foco.y > F.y ? 600 : sim.tAbre < 0 ? 600 : foco.x),
      );
    const sv = 1 - Math.exp(-dt * 4);
    c.y += (ty - c.y) * sv;
    c.x += (tx - c.x) * sv;
    c.z += (tz - c.z) * (1 - Math.exp(-dt * 2));
    dibujar(cx, j, t, base * c.z, vistaRef.current);
    if (t - j.tLista > 220) {
      j.tLista = t;
      pintarLugares(j);
      setAvance(Math.min(1, Math.max(0, (foco.y - 760) / (F.meta - 760))));
    }
  };

  const iniciar = async (lista: Negocio[], demo: boolean) => {
    Son.listo();
    const boletosLista: Negocio[] = [];
    for (const n of lista) for (let i = 0; i < n.boletos; i++) boletosLista.push(n);
    const orden = Motor.revolver(boletosLista);
    const sim = Motor.crear({
      n: orden.length,
      semilla: Motor.entero(4294967295),
      duracion: demo ? "corta" : estadoRef.current.largo,
    }) as unknown as Sim;
    flushSync(() => {
      setVista("carrera");
      setCarreraDemo(demo);
      setCarreraPremio(demo ? "Negocios inventados" : estadoRef.current.premio || "Tómbola BNI Concordia");
      setFase("mezcla");
      setConteo("");
      setLugares([]);
      setAvance(0);
      setSalirBloqueado(false);
      setGanador(null);
      setAviso(null);
    });
    medir();
    const dib = new Map();
    const tam = 200;
    for (const n of lista) dib.set(n, { c: await pintarBola(n, tam), u: await urlBola(n, 110) });
    for (const c of sim.pista.col as Array<{ y0: number; y1: number; est?: unknown }>) {
      const m = (c.y0 + c.y1) / 2;
      const tramo = (sim.pista.tramos.find((t: { y0: number; y1: number }) => m >= t.y0 && m < t.y1) ||
        sim.pista.tramos[0]) as { color: keyof typeof EST };
      c.est = EST[tramo.color];
    }
    const yo: Partida = {
      sim,
      orden,
      dib,
      demo,
      fase: "mezcla",
      cam: { x: 600, y: Motor.TAMBOR.y + 20, z: 1 },
      esc: 1,
      acum: 0,
      ult: 0,
      ondas: [],
      brillo: pintarBrillo(tam),
      tLista: 0,
      relojes: [],
      gano: null,
      ordenFinal: [],
      cerrado: false,
    };
    J.current = yo;
    const ciclo = (t: number) => {
      if (J.current !== yo || yo.cerrado) return;
      cuadro(yo, t);
      if (!yo.cerrado) requestAnimationFrame(ciclo);
    };
    requestAnimationFrame(ciclo);
  };

  const soltar = () => {
    const j = J.current;
    if (!j || j.fase !== "mezcla") return;
    j.fase = "cuenta";
    setFase("cuenta");
    ["3", "2", "1", ""].forEach((s, i) =>
      j.relojes.push(
        window.setTimeout(() => {
          setConteo(s);
          if (s) Son.tono(440, 0.25, 0.3, "triangle");
          else {
            Son.tono(880, 0.6, 0.34, "triangle");
            j.sim.abrir();
            j.fase = "carrera";
            setFase("carrera");
          }
        }, i * 850),
      ),
    );
  };

  useEffect(() => {
    soltarRef.current = soltar;
    pantallaRef.current = pantallaCompleta;
  });

  const salir = () => {
    if (J.current) J.current.relojes.forEach((id: number) => clearTimeout(id));
    J.current = null;
    setSalirBloqueado(false);
    setGanador(null);
    setConteo("");
    setVista("registro");
    setLugares([]);
  };

  const abrirEditor = (n: Negocio) => {
    setEditorId(n.id);
    setEditorNombre(n.nombre);
    editorRef.current?.showModal();
  };

  const cerrarEditor = () => {
    const n = estadoRef.current.negocios.find((x) => x.id === editorId);
    if (n) {
      const v = editorNombre.trim();
      const otro = v && porNombre(v);
      if (v && (!otro || otro.id === n.id)) {
        aplicar((prev) => ({
          ...prev,
          negocios: prev.negocios.map((x) => (x.id === n.id ? { ...x, nombre: v } : x)),
        }));
      } else if (otro) {
        avisar(`Ya hay otro negocio llamado “${v}”; se conservó el nombre anterior.`);
        aplicar((prev) => prev);
      } else aplicar((prev) => prev);
    }
    setEditorId(null);
  };

  const cuentaTexto =
    boletos > TOPE
      ? `Hay ${boletos} bolitas y caben ${TOPE}. Quita boletos para poder iniciar.`
      : activos.length < 2
        ? "Agrega al menos dos negocios que participen."
        : boletos === activos.length
          ? `${boletos} bolitas en juego`
          : `${boletos} bolitas en juego, de ${activos.length} negocios`;

  return (
    <div className={`app${vista === "registro" ? " registro" : ""}`}>
      <main id="registro" hidden={vista !== "registro"}>
        <section id="cabeza">
          <header>
            <h1>Tómbola BNI Concordia</h1>
            <div>
              <button
                className="suave"
                type="button"
                onClick={() => {
                  const f = new Date();
                  const u = URL.createObjectURL(
                    new Blob([JSON.stringify({ app: "tombola-bni", v: 1, estado })], {
                      type: "application/json",
                    }),
                  );
                  const a = document.createElement("a");
                  a.href = u;
                  a.download = `Respaldo tombola ${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}.json`;
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(u), 5000);
                  avisar("Respaldo guardado en tus descargas. Ábrelo en otra computadora con “Abrir respaldo”.");
                }}
              >
                Guardar respaldo
              </button>
              <button
                className="suave"
                type="button"
                onClick={() => {
                  if (respaldoRef.current) {
                    respaldoRef.current.value = "";
                    respaldoRef.current.click();
                  }
                }}
              >
                Abrir respaldo
              </button>
              <button
                className="suave"
                type="button"
                onClick={() => {
                  if (!estado.negocios.length && !estado.ganadores.length) {
                    avisar("La tómbola ya está vacía.");
                    return;
                  }
                  const antes = estado;
                  aplicar({ ...estado, premio: "", negocios: [], ganadores: [] });
                  avisar("Se quitaron todos los negocios y ganadores.", ["Deshacer", () => aplicar(antes)], 12000);
                }}
              >
                Vaciar todo
              </button>
            </div>
          </header>
          <form
            id="alta"
            autoComplete="off"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await logoEnCamino.current;
              } catch {
                /* ya se avisó */
              }
              logoEnCamino.current = null;
              const v = nombreAlta.trim();
              if (!v) {
                avisar("Escribe el nombre del negocio.");
                return;
              }
              if (porNombre(v)) {
                avisar(`“${v}” ya está en la tómbola. Para darle más oportunidades, sube sus boletos.`);
                return;
              }
              const nuevo = crearNegocio(v, logoAlta, estadoRef.current);
              aplicar((prev) => ({ ...prev, negocios: [...prev.negocios, nuevo] }));
              setRecienId(nuevo.id);
              setLogoAlta(null);
              setNombreAlta("");
            }}
          >
            <button
              type="button"
              className={`pone${logoAlta ? " con" : ""}`}
              id="alta-logo"
              onClick={() =>
                pedirArchivo(async (f) => {
                  try {
                    logoEnCamino.current = leerLogo(f);
                    setLogoAlta(await logoEnCamino.current);
                  } catch {
                    avisar(`No se pudo leer “${f.name}”. Usa una imagen PNG, JPG, SVG o WebP.`);
                  }
                })
              }
            >
              {logoAlta && logoAltaUrl ? <img src={logoAltaUrl} alt="Logo elegido, haz clic para cambiarlo" /> : "Poner logo"}
            </button>
            <input
              type="text"
              id="alta-nombre"
              placeholder="Nombre del negocio"
              aria-label="Nombre del negocio"
              maxLength={60}
              value={nombreAlta}
              onChange={(e) => setNombreAlta(e.target.value)}
              onPaste={(e) => {
                const l = e.clipboardData
                  .getData("text")
                  .split(/[\r\n]+/)
                  .map((s) => s.trim())
                  .filter(Boolean);
                if (l.length < 2) return;
                e.preventDefault();
                const antes = estadoRef.current;
                let k = 0;
                aplicar((prev) => {
                  const negocios = [...prev.negocios];
                  for (const s of l)
                    if (!negocios.find((n) => normal(n.nombre) === normal(s))) {
                      negocios.push(crearNegocio(s, null, { ...prev, negocios }));
                      k++;
                    }
                  return { ...prev, negocios };
                });
                avisar(`Se agregaron ${k} negocios${k < l.length ? `; ${l.length - k} ya estaban` : ""}.`, [
                  "Deshacer",
                  () => aplicar(antes),
                ]);
              }}
            />
            <button className="si">Agregar</button>
          </form>
          <p id="pista-ayuda">El logo también se puede poner después: arrastra la imagen sobre su bolita o haz clic en ella.</p>
        </section>
        <ul
          id="charola"
          aria-label="Negocios en la tómbola"
          ref={charolaRef}
          className={sueltaCharola ? "suelta" : undefined}
          onDragOver={(e) => {
            e.preventDefault();
            setSueltaCharola(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setSueltaCharola(false);
          }}
          onDrop={async (e) => {
            e.preventDefault();
            setSueltaCharola(false);
            const fs = [...e.dataTransfer.files];
            let k = 0,
              mal = 0;
            if (!fs.length) return;
            const cambios: { nombre: string; logo: Logo; existente?: Negocio }[] = [];
            for (const f of fs)
              try {
                const logo = await leerLogo(f);
                const nombre =
                  f.name
                    .replace(/\.[^.]+$/, "")
                    .replace(/[_-]+/g, " ")
                    .replace(/\blogo(tipo)?\b/gi, "")
                    .replace(/\s+/g, " ")
                    .trim() || "Negocio";
                cambios.push({ nombre, logo, existente: porNombre(nombre) });
                k++;
              } catch {
                mal++;
              }
            invalidarBolas();
            aplicar((prev) => {
              const negocios = [...prev.negocios];
              for (const c of cambios) {
                const ya = negocios.find((n) => normal(n.nombre) === normal(c.nombre));
                if (ya) {
                  const i = negocios.indexOf(ya);
                  negocios[i] = { ...ya, logo: c.logo, zoom: 1 };
                } else negocios.push(crearNegocio(c.nombre, c.logo, { ...prev, negocios }));
              }
              return { ...prev, negocios };
            });
            avisar(
              `${k} ${k === 1 ? "logo listo" : "logos listos"}${mal ? `; ${mal} no se pudieron leer` : ""}. Haz clic en una bolita para corregir su nombre.`,
              null,
              8000,
            );
          }}
        >
          {!estado.negocios.length && (
            <li id="vacio" style={{ textAlign: "left" }}>
              <h2 style={{ fontSize: 30 }}>La charola está vacía</h2>
              <p>Escribe arriba el primer negocio. También puedes pegar una lista completa, un nombre por línea.</p>
              <button
                className="boton"
                type="button"
                onClick={() =>
                  iniciar(
                    DEMO.map((nombre, i) => ({
                      id: "d" + i,
                      nombre,
                      boletos: 1,
                      logo: null,
                      zoom: 1,
                      activo: true,
                      color: COLORES[i % COLORES.length],
                    })),
                    true,
                  )
                }
              >
                Ver una demostración
              </button>
            </li>
          )}
          {estado.negocios.map((n) => (
            <li
              key={n.id}
              className={`${n.id === recienId ? "nueva" : ""} ${!n.activo ? "no" : ""} ${sueltaId === n.id ? "suelta" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setSueltaId(n.id);
              }}
              onDragLeave={() => setSueltaId(null)}
              onDrop={async (e) => {
                const f = e.dataTransfer.files;
                if (f.length !== 1) return;
                e.preventDefault();
                e.stopPropagation();
                setSueltaCharola(false);
                setSueltaId(null);
                await ponerLogo(n.id, f[0]);
              }}
            >
              <button className="hoyo" type="button" aria-label={"Editar " + n.nombre} onClick={() => abrirEditor(n)}>
                <BolaImg negocio={n} />
              </button>
              <b>{n.nombre}</b>
              {n.boletos > 1 && <span className="veces">×{n.boletos}</span>}
              {!n.activo ? (
                <small>{estado.ganadores.some((g) => g.negocio === n.id) ? "Ya ganó" : "No participa"}</small>
              ) : !n.logo ? (
                <small>Falta logo</small>
              ) : null}
            </li>
          ))}
          {Array.from({ length: huecos }, (_, i) => (
            <li key={"h" + i} aria-hidden="true">
              <span className="hoyo" />
            </li>
          ))}
        </ul>
      </main>

      <main id="carrera" hidden={vista !== "carrera"}>
        <canvas id="lienzo" aria-label="Carrera de bolitas" ref={lienzoRef} />
        <div id="conteo" aria-hidden="true">
          {conteo ? <i>{conteo}</i> : null}
        </div>
      </main>

      <aside id="panel">
        <div id="p-registro" hidden={vista !== "registro"}>
          <label className="campo" htmlFor="premio">
            Premio de este sorteo
          </label>
          <input
            type="text"
            id="premio"
            placeholder="¿Qué se rifa?"
            maxLength={80}
            autoComplete="off"
            value={estado.premio}
            onChange={(e) => aplicar({ ...estado, premio: e.target.value })}
          />
          <fieldset>
            <legend>Recorrido</legend>
            <div className="largos">
              {(
                [
                  ["corta", "Corto", "15 s"],
                  ["media", "Medio", "30 s"],
                  ["larga", "Largo", "45 s"],
                ] as [Largo, string, string][]
              ).map(([valor, titulo, tiempo]) => (
                <label key={valor}>
                  <input
                    type="radio"
                    name="largo"
                    value={valor}
                    checked={estado.largo === valor}
                    onChange={() => aplicar({ ...estado, largo: valor })}
                  />
                  {titulo}
                  <small>{tiempo}</small>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="marca">
            <input
              type="checkbox"
              id="sacar"
              checked={estado.sacar}
              onChange={(e) => aplicar({ ...estado, sacar: e.target.checked })}
            />
            <span>Quien gane ya no participa en los siguientes sorteos</span>
          </label>
          <p id="cuenta" role="status">
            {cuentaTexto}
          </p>
          <button
            className="grande"
            id="b-iniciar"
            type="button"
            disabled={activos.length < 2 || boletos > TOPE}
            onClick={() => iniciar(activos, false)}
          >
            Ir a la tómbola
          </button>
          <section id="historial" hidden={!estado.ganadores.length}>
            <h2>Ganadores</h2>
            <ul id="ganadores">
              {estado.ganadores.map((g: Ganador) => (
                <li key={g.negocio + g.fecha}>
                  <img src={g.bola} alt="" />
                  <div>
                    <b>{g.nombre}</b>
                    <span>
                      {(g.premio ? g.premio + ", " : "") +
                        new Date(g.fecha).toLocaleString("es-MX", {
                          day: "numeric",
                          month: "short",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                    </span>
                  </div>
                  <button
                    className="suave"
                    type="button"
                    aria-label={"Quitar a " + g.nombre + " de los ganadores"}
                    onClick={() => {
                      const antes = estado;
                      aplicar((prev) => {
                        const ganadores = prev.ganadores.filter((o) => o !== g && !(o.negocio === g.negocio && o.fecha === g.fecha));
                        return {
                          ...prev,
                          ganadores,
                          negocios: prev.negocios.map((n) =>
                            n.id === g.negocio && !ganadores.some((o) => o.negocio === n.id)
                              ? { ...n, activo: true }
                              : n,
                          ),
                        };
                      });
                      avisar(`${g.nombre} vuelve a participar.`, ["Deshacer", () => aplicar(antes)]);
                    }}
                  >
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <div id="p-carrera" hidden={vista !== "carrera"}>
          <p className="dato" id="c-dato">
            {carreraDemo ? "Demostración" : estado.premio ? "Se rifa" : ""}
          </p>
          <h2 id="c-premio">{carreraPremio}</h2>
          <div id="avance">
            <i style={{ transform: `scaleX(${avance})` }} />
          </div>
          <ol id="lugares">
            {lugares.map((l) => (
              <li key={l.i} style={{ transform: `translateY(${(l.puesto - 1) * 58}px)` }}>
                <em>{l.puesto}</em>
                <img src={l.bola} alt="" />
                <b>{l.nombre}</b>
              </li>
            ))}
          </ol>
          <button className="grande" id="b-soltar" type="button" hidden={fase !== "mezcla" && fase !== "cuenta"} disabled={fase !== "mezcla"} onClick={soltar}>
            Soltar las bolitas
          </button>
          <div id="mandos">
            <button className="suave" id="b-sonido" type="button" onClick={() => setSonido((s) => !s)}>
              {sonido ? "Quitar sonido" : "Poner sonido"}
            </button>
            <button className="suave" id="b-pantalla" type="button" onClick={pantallaCompleta}>
              {pantalla ? "Salir de pantalla completa" : "Pantalla completa"}
            </button>
            <button className="suave" id="b-salir" type="button" disabled={salirBloqueado} onClick={salir}>
              Salir
            </button>
          </div>
        </div>
      </aside>

      <section
        id="ganador"
        hidden={!ganador}
        role="alert"
        style={ganador ? ({ ["--x" as string]: ganador.x + "px", ["--y" as string]: ganador.y + "px" } as React.CSSProperties) : undefined}
      >
        <canvas id="confeti" ref={confetiRef} />
        {ganador && (
          <>
            {ganador.bola ? <img id="g-bola" alt="" src={ganador.bola} /> : null}
            <p id="g-premio">{ganador.premio}</p>
            <h2 id="g-nombre">{ganador.nombre}</h2>
            <section id="g-lista" aria-label="Así quedaron">
              <h3>Así quedaron</h3>
              <ol>
                {ganador.lugares.map((l) => (
                  <li key={l.puesto}>
                    <em>{l.puesto}</em>
                    {l.bola ? <img src={l.bola} alt="" /> : <span />}
                    <b>{l.nombre}</b>
                  </li>
                ))}
              </ol>
            </section>
            <button className="grande" id="b-seguir" type="button" onClick={salir}>
              {ganador.demo ? "Registrar negocios" : "Siguiente sorteo"}
            </button>
            <a className="pie-enlace" href="https://argaweb.com" target="_blank" rel="noopener noreferrer">
              Powered by ARGA | Desarrollo de software
            </a>
          </>
        )}
      </section>

      <dialog
        id="editor"
        aria-label="Editar negocio"
        ref={editorRef}
        onClose={cerrarEditor}
        onPaste={async (e) => {
          const f = [...e.clipboardData.files][0];
          if (f && editorId) {
            e.preventDefault();
            await ponerLogo(editorId, f);
          }
        }}
      >
        <form
          method="dialog"
          id="f-editor"
          onSubmit={(e) => {
            e.preventDefault();
            editorRef.current?.close();
          }}
        >
          <div id="vista">
            <img id="e-bola" alt="Así se ve la bolita" src={editorBola || undefined} />
            <button
              type="button"
              className="boton"
              id="e-cambiar"
              onClick={() => editorId && pedirArchivo((f) => void ponerLogo(editorId, f))}
            >
              {editor?.logo ? "Cambiar logo" : "Poner logo"}
            </button>
            <button
              type="button"
              className="boton gris"
              id="e-sin"
              hidden={!editor?.logo}
              onClick={() => {
                if (!editorId) return;
                invalidarBolas();
                aplicar((prev) => ({
                  ...prev,
                  negocios: prev.negocios.map((n) => (n.id === editorId ? { ...n, logo: null } : n)),
                }));
              }}
            >
              Quitar logo
            </button>
          </div>
          <div>
            <label htmlFor="e-nombre">Nombre del negocio</label>
            <input
              type="text"
              id="e-nombre"
              maxLength={60}
              autoComplete="off"
              value={editorNombre}
              onChange={(e) => setEditorNombre(e.target.value)}
            />
            <div className="fila" id="e-ajuste" hidden={!editor?.logo}>
              <label htmlFor="e-zoom">Tamaño del logo</label>
              <input
                type="range"
                id="e-zoom"
                min={0.5}
                max={2}
                step={0.02}
                value={editor?.zoom || 1}
                onChange={(e) => {
                  const zoom = +e.target.value;
                  invalidarBolas();
                  aplicar((prev) => ({
                    ...prev,
                    negocios: prev.negocios.map((n) => (n.id === editorId ? { ...n, zoom } : n)),
                  }));
                }}
              />
              <label style={{ marginTop: 12 }} id="l-fondo">
                Fondo de la bolita
              </label>
              <div className="fondos" role="group" aria-labelledby="l-fondo">
                {["#FFFFFF", "#24262C", "#CF2030"].map((f) => (
                  <button
                    key={f}
                    type="button"
                    data-f={f}
                    style={{ background: f }}
                    aria-label={f === "#FFFFFF" ? "Blanco" : f === "#24262C" ? "Negro" : "Rojo"}
                    onClick={() => {
                      if (!editor?.logo) return;
                      invalidarBolas();
                      aplicar((prev) => ({
                        ...prev,
                        negocios: prev.negocios.map((n) =>
                          n.id === editorId && n.logo ? { ...n, logo: { ...n.logo, fondo: f } } : n,
                        ),
                      }));
                    }}
                  />
                ))}
                <input
                  type="color"
                  id="e-fondo"
                  aria-label="Otro color"
                  value={editor?.logo?.fondo || "#FFFFFF"}
                  onChange={(e) => {
                    const fondo = e.target.value;
                    invalidarBolas();
                    aplicar((prev) => ({
                      ...prev,
                      negocios: prev.negocios.map((n) =>
                        n.id === editorId && n.logo ? { ...n, logo: { ...n.logo, fondo } } : n,
                      ),
                    }));
                  }}
                />
              </div>
            </div>
            <div className="fila">
              <label>Boletos (cada uno es una bolita)</label>
              <div className="mas">
                <button
                  type="button"
                  className="boton gris"
                  id="e-menos"
                  aria-label="Un boleto menos"
                  onClick={() =>
                    aplicar((prev) => ({
                      ...prev,
                      negocios: prev.negocios.map((n) =>
                        n.id === editorId ? { ...n, boletos: Math.max(1, n.boletos - 1) } : n,
                      ),
                    }))
                  }
                >
                  −
                </button>
                <output id="e-boletos">{editor?.boletos || 1}</output>
                <button
                  type="button"
                  className="boton gris"
                  id="e-mas"
                  aria-label="Un boleto más"
                  onClick={() =>
                    aplicar((prev) => ({
                      ...prev,
                      negocios: prev.negocios.map((n) =>
                        n.id === editorId ? { ...n, boletos: Math.min(20, n.boletos + 1) } : n,
                      ),
                    }))
                  }
                >
                  +
                </button>
              </div>
            </div>
            <label className="marca">
              <input
                type="checkbox"
                id="e-activo"
                checked={!!editor?.activo}
                onChange={(e) => {
                  const activo = e.target.checked;
                  aplicar((prev) => ({
                    ...prev,
                    negocios: prev.negocios.map((n) => (n.id === editorId ? { ...n, activo } : n)),
                  }));
                }}
              />
              <span>Participa en el sorteo</span>
            </label>
            <footer>
              <button
                type="button"
                className="boton gris"
                id="e-borrar"
                onClick={() => {
                  const n = editor;
                  if (!n) return;
                  const i = estado.negocios.indexOf(n);
                  setEditorId(null);
                  editorRef.current?.close();
                  aplicar((prev) => ({ ...prev, negocios: prev.negocios.filter((x) => x.id !== n.id) }));
                  avisar(`Se eliminó ${n.nombre}.`, [
                    "Deshacer",
                    () =>
                      aplicar((prev) => {
                        const negocios = [...prev.negocios];
                        negocios.splice(i, 0, n);
                        return { ...prev, negocios };
                      }),
                  ]);
                }}
              >
                Eliminar
              </button>
              <button className="boton">Listo</button>
            </footer>
          </div>
        </form>
      </dialog>

      <div id="barra-movil" hidden={vista !== "registro"}>
        <span>{cuentaTexto}</span>
        <button
          className="grande"
          type="button"
          disabled={activos.length < 2 || boletos > TOPE}
          onClick={() => iniciar(activos, false)}
        >
          Ir a la tómbola
        </button>
      </div>

      <footer id="pie">
        <a href="https://argaweb.com" target="_blank" rel="noopener noreferrer">
          Powered by ARGA | Desarrollo de software
        </a>
      </footer>

      <div id="aviso" role="status" hidden={!aviso}>
        <span>{aviso?.texto}</span>
        <button
          hidden={!aviso?.accion}
          type="button"
          onClick={() => {
            const accion = aviso?.accion;
            setAviso(null);
            accion?.[1]();
          }}
        >
          {aviso?.accion?.[0]}
        </button>
      </div>
      <input
        type="file"
        id="archivo"
        accept="image/*"
        hidden
        ref={archivoRef}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) archivoPedido.current?.(f);
        }}
      />
      <input
        type="file"
        id="archivo-respaldo"
        accept=".json,application/json"
        hidden
        ref={respaldoRef}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            const d = JSON.parse(await f.text());
            if (d.app !== "tombola-bni") throw 0;
            const antes = estadoRef.current;
            aplicar(revisar(d.estado));
            avisar(
              `Respaldo abierto: ${d.estado?.negocios?.length || 0} negocios.`,
              antes.negocios.length ? ["Deshacer", () => aplicar(antes)] : null,
              9000,
            );
          } catch {
            avisar("Ese archivo no es un respaldo de la tómbola.");
          }
        }}
      />
    </div>
  );
}
