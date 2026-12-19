import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Nunito_Sans } from "next/font/google";
import "./globals.css";

const titular = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["700", "800", "900"],
  variable: "--font-titular",
});

const cuerpo = Nunito_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-cuerpo",
});

export const metadata: Metadata = {
  title: "Tómbola BNI Concordia",
  description: "Sorteo de negocios para la rifa de BNI Concordia.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#CF2030",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-MX" className={`${titular.variable} ${cuerpo.variable}`}>
      <body>{children}</body>
    </html>
  );
}
