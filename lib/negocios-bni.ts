import { leerLogo } from "@/lib/logos";
import { COLORES, type Estado, type Negocio } from "@/lib/types";

export const NEGOCIOS_BNI = [
  { id: "bni-allegro", nombre: "Allegro Escuela de Danza", archivo: "/logos/allegro.webp" },
  { id: "bni-andrea", nombre: "Andrea Santiago", archivo: "/logos/andrea-santiago.webp" },
  { id: "bni-arga", nombre: "ARGA Desarrollo de Software", archivo: "/logos/arga.webp" },
  { id: "bni-conchita", nombre: "Conchita Plata Joyería", archivo: "/logos/conchita-plata.webp" },
  { id: "bni-confia", nombre: "Confía", archivo: "/logos/confia.webp" },
  { id: "bni-crea", nombre: "Crea", archivo: "/logos/crea.webp" },
  { id: "bni-energioax", nombre: "Energioax", archivo: "/logos/energioax.webp" },
  { id: "bni-formas", nombre: "Formas", archivo: "/logos/formas.webp" },
  { id: "bni-hcp", nombre: "HCP Publicidad", archivo: "/logos/hcp-publicidad.webp" },
  { id: "bni-hook", nombre: "Hook Blue", archivo: "/logos/hook-blue.webp" },
  { id: "bni-kasua", nombre: "Distribuidora Kasúa", archivo: "/logos/kasua.webp" },
  { id: "bni-cruz", nombre: "Ladrillera Cruz Martínez", archivo: "/logos/ladrillera-cruz-martinez.webp" },
  { id: "bni-leyva", nombre: "Leyva Bakery", archivo: "/logos/leyva-bakery.webp" },
  { id: "bni-mezcal", nombre: "El Mezcal de la Casa", archivo: "/logos/mezcal-de-la-casa.webp" },
  { id: "bni-monoblock", nombre: "Monoblock Bloquera", archivo: "/logos/monoblock.webp" },
  { id: "bni-oax", nombre: "Oax Seguros y Fianzas", archivo: "/logos/oax-seguros.webp" },
  { id: "bni-oaxaca", nombre: "Oaxaca en una Casa", archivo: "/logos/oaxaca-en-una-casa.webp" },
  { id: "bni-proyecta", nombre: "Proyecta", archivo: "/logos/proyecta.webp" },
  { id: "bni-acf", nombre: "ACF Asesores y Consultores", archivo: "/logos/acf.webp" },
  { id: "bni-salas", nombre: "Salas Art Gallery", archivo: "/logos/salas-art-gallery.webp" },
  { id: "bni-monterrey", nombre: "Seguros Monterrey", archivo: "/logos/seguros-monterrey.webp" },
  { id: "bni-vasquez", nombre: "Vásquez & Asociados", archivo: "/logos/vasquez.webp" },
  { id: "bni-virmy", nombre: "Virmy", archivo: "/logos/virmy.webp" },
  { id: "bni-xhen", nombre: "XHEN", archivo: "/logos/xhen.webp" },
  { id: "bni-adn", nombre: "ADN Telecomunicaciones", archivo: "/logos/adn-telecomunicaciones.webp" },
  { id: "bni-rc", nombre: "RC Hotel & Home", archivo: "/logos/rc-hotel-home.webp" },
  { id: "bni-aso", nombre: "ASO Motors", archivo: "/logos/aso-motors.webp" },
  { id: "bni-logo-p", nombre: "Logo P", archivo: "/logos/logo-p.webp" },
] as const;

export const normalNombre = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");

const NOMBRES_BNI = new Set(NEGOCIOS_BNI.map((n) => normalNombre(n.nombre)));

async function logoDeRuta(ruta: string) {
  const res = await fetch(ruta);
  if (!res.ok) throw new Error(ruta);
  const blob = await res.blob();
  const archivo = new File([blob], ruta.split("/").pop() || "logo.webp", {
    type: blob.type || "image/webp",
  });
  return leerLogo(archivo);
}

export async function negociosBni(): Promise<Negocio[]> {
  const lista: Negocio[] = [];
  for (let i = 0; i < NEGOCIOS_BNI.length; i++) {
    const item = NEGOCIOS_BNI[i];
    let logo = null;
    try {
      logo = await logoDeRuta(item.archivo);
    } catch {
      logo = null;
    }
    lista.push({
      id: item.id,
      nombre: item.nombre,
      logo,
      zoom: 1,
      boletos: 1,
      activo: true,
      color: COLORES[i % COLORES.length],
    });
  }
  return lista;
}

export async function completarNegociosBni(actual: Estado): Promise<{ estado: Estado; cambio: boolean }> {
  const oficiales = await negociosBni();
  const hayOficial = actual.negocios.some((n) => NOMBRES_BNI.has(normalNombre(n.nombre)));
  if (!actual.negocios.length || !hayOficial) {
    return { estado: { ...actual, negocios: oficiales }, cambio: true };
  }

  const porNombre = new Map(oficiales.map((n) => [normalNombre(n.nombre), n]));
  let cambio = false;
  const negocios = actual.negocios.map((n) => {
    const oficial = porNombre.get(normalNombre(n.nombre));
    if (oficial?.logo && !n.logo) {
      cambio = true;
      return { ...n, logo: oficial.logo };
    }
    return n;
  });
  for (const oficial of oficiales) {
    if (!negocios.some((n) => normalNombre(n.nombre) === normalNombre(oficial.nombre))) {
      negocios.push(oficial);
      cambio = true;
    }
  }
  return { estado: { ...actual, negocios }, cambio };
}
