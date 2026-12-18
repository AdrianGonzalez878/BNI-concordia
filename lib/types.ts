export type Logo = {
  src: string;
  w: number;
  h: number;
  rad: number;
  modo: "contener" | "cubrir";
  fondo: string;
};

export type Negocio = {
  id: string;
  nombre: string;
  logo: Logo | null;
  zoom: number;
  boletos: number;
  activo: boolean;
  color: string;
};

export type Ganador = {
  negocio: string;
  nombre: string;
  premio: string;
  fecha: number;
  bola: string;
};

export type Largo = "corta" | "media" | "larga";

export type Estado = {
  premio: string;
  largo: Largo;
  sacar: boolean;
  negocios: Negocio[];
  ganadores: Ganador[];
};

export const COLORES = [
  "#CF2030",
  "#1F6FB2",
  "#E07B00",
  "#24262C",
  "#2A8050",
  "#7A3E9D",
  "#D13C72",
  "#0B7F86",
  "#8A5A2B",
  "#5060C4",
];

export const TOPE = 120;

export const ESTADO_VACIO: Estado = {
  premio: "",
  largo: "media",
  sacar: true,
  negocios: [],
  ganadores: [],
};
