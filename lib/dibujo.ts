// @ts-nocheck
import { Motor } from "@/lib/motor";
import { TIT } from "@/lib/logos";

export const EST = {
  rojo: { f: "#CF2030", g: "#BD1828", o: "#FFFFFF", d: "#8C0E1C", s: "rgba(70,0,10,.28)" },
  claro: { f: "#E6E7EA", g: "#D6D8DD", o: "#CF2030", d: "#24262C", s: "rgba(30,32,42,.2)" },
  tinta: { f: "#24262C", g: "#30333B", o: "#F2F3F5", d: "#CF2030", s: "rgba(0,0,0,.42)" },
};

export function dibujar(cx, j, t, k, vista) {
  const { sim, cam } = j;
  const P = sim.pista;
  const T = Motor.TAMBOR;
  const al = j.acum / Motor.DT;
  const r = sim.r;
  const { dpr, cw, chh } = vista;
  cx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (cw / 2 - cam.x * k), dpr * (chh / 2 - cam.y * k));
  cx.lineCap = "round";
  cx.lineJoin = "round";
  const x0 = cam.x - cw / 2 / k,
    x1 = cam.x + cw / 2 / k,
    y0 = cam.y - chh / 2 / k,
    y1 = cam.y + chh / 2 / k;
  const capsula = (c, g) => {
    cx.lineWidth = c.r * 2 * (g || 1);
    cx.beginPath();
    cx.moveTo(c.ax, c.ay);
    cx.lineTo(c.bx, c.by);
    cx.stroke();
  };
  const disco = (x, y, r) => {
    cx.beginPath();
    cx.arc(x, y, r, 0, 6.2832);
    cx.fill();
  };
  const letrero = (txt, y, color, ancho, x = 600, alto = 460) => {
    cx.font = `900 100px ${TIT}`;
    const m = cx.measureText(txt),
      tam = Math.min((100 * ancho) / m.width, alto / 0.72);
    cx.font = `900 ${tam}px ${TIT}`;
    cx.fillStyle = color;
    cx.textAlign = "center";
    cx.textBaseline = "alphabetic";
    cx.fillText(txt, x, y + tam * 0.36);
  };
  for (const s of P.tramos)
    if (s.y1 > y0 && s.y0 < y1) {
      const e = EST[s.color],
        a = Math.max(s.y0, y0 - 2),
        b = Math.min(s.y1, y1 + 2);
      cx.fillStyle = e.f;
      cx.fillRect(x0, a, x1 - x0, b - a + 1);
      if (s.nombre && s.tipo !== "meta") letrero(s.nombre.toUpperCase(), (s.y0 + s.y1) / 2, e.g, 1120);
      cx.fillStyle = e.g;
      if (x0 < 0) cx.fillRect(x0, a, -x0, b - a + 1);
      if (x1 > 1200) cx.fillRect(1200, a, x1 - 1200, b - a + 1);
      cx.fillStyle = e.d;
      cx.fillRect(-9, a, 9, b - a + 1);
      cx.fillRect(1200, a, 9, b - a + 1);
    }
  const F = P.final,
    ver = P.col.filter((c) => c.y1 > y0 - 30 && c.y0 < y1 + 30);
  if (y1 > F.y) {
    cx.fillStyle = "#8C0E1C";
    for (const s of P.solidos.slice(-2)) {
      cx.beginPath();
      s.forEach((p, i) => (i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])));
      cx.fill();
    }
    cx.fillRect(x0, F.y + 40, Math.max(0, -x0), F.fondo - F.y - 40);
    cx.fillRect(1200, F.y + 40, Math.max(0, x1 - 1200), F.fondo - F.y - 40);
    letrero("META", F.meta - 130, "#FFFFFF", 205, 328);
    letrero("META", F.meta - 130, "#FFFFFF", 205, 872);
    for (let a = 0; a < 10; a++)
      for (let b = 0; b < 2; b++) {
        cx.fillStyle = (a + b) % 2 ? "#24262C" : "#fff";
        cx.fillRect(450 + a * 30, F.meta - 30 + b * 30, 30, 30);
      }
  }
  for (let i = 0; i < P.solidos.length - 2; i++) {
    const s = P.solidos[i];
    if (s[2][1] < y0 || s[0][1] > y1) continue;
    const e = EST[P.tramos.find((q) => s[1][1] < q.y1).color];
    cx.fillStyle = e.o;
    cx.beginPath();
    s.forEach((p, i) => (i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])));
    cx.fill();
  }
  if (T.y + T.R + 200 > y0) tamborAtras(cx, j, disco, capsula, letrero);
  cx.save();
  cx.translate(8, 14);
  for (const c of ver) {
    if (c.tipo === "cuna" || c.tipo === "embudo") continue;
    cx.fillStyle = cx.strokeStyle = c.est.s;
    if (c.k === "c") disco(c.x, c.y, c.r);
    else capsula(c);
  }
  for (const b of sim.bolas)
    if (!b.fuera && b.y > y0 - 60 && b.y < y1 + 60) {
      cx.fillStyle = "rgba(20,0,5,.26)";
      disco(b.ox + (b.x - b.ox) * al, b.oy + (b.y - b.oy) * al, r);
    }
  cx.restore();
  for (const c of ver) {
    const e = c.est,
      g = Math.max(0, 1 - (sim.t - c.golpe) / 0.2);
    cx.fillStyle = cx.strokeStyle = e.o;
    if (c.k === "s") {
      if (c.tipo === "palo") {
        cx.strokeStyle = cx.fillStyle = e.d;
        disco(c.px, c.py, 12);
      }
      capsula(c);
      if (c.tipo === "compuerta") {
        cx.strokeStyle = e.d;
        const s = c.ax < -1000 ? -1 : 1,
          x = s < 0 ? c.bx : c.ax;
        cx.lineWidth = 22;
        cx.beginPath();
        cx.moveTo(x, c.ay);
        cx.lineTo(x + s * 46, c.ay);
        cx.stroke();
      }
    } else if (c.tipo === "rebote") {
      disco(c.x, c.y, c.r * (1 + 0.14 * g));
      cx.fillStyle = g > 0.1 ? e.o : e.f;
      disco(c.x, c.y, c.r * 0.72);
      cx.fillStyle = e.d;
      disco(c.x, c.y, c.r * 0.46 * (1 + 0.4 * g));
    } else if (c.tipo === "maza") {
      disco(c.x, c.y, c.r);
      cx.fillStyle = e.d;
      disco(c.x, c.y, c.r * 0.78);
      cx.fillStyle = e.o;
      disco(c.x, c.y, c.r * 0.3);
    } else if (c.tipo === "eje") {
      cx.fillStyle = e.d;
      disco(c.x, c.y, c.r);
    } else disco(c.x, c.y, c.r * (1 + 0.5 * g));
  }
  for (const o of j.ondas) {
    const g = (t - o.t) / 350;
    cx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - g)})`;
    cx.lineWidth = 6 * (1 - g) + 1;
    cx.beginPath();
    cx.arc(o.x, o.y, 14 + 60 * g, 0, 7);
    cx.stroke();
  }
  for (const b of sim.bolas) {
    if (b.fuera || b.y < y0 - 60 || b.y > y1 + 60) continue;
    const x = b.ox + (b.x - b.ox) * al,
      y = b.oy + (b.y - b.oy) * al;
    cx.save();
    cx.translate(x, y);
    cx.rotate(b.oa + (b.a - b.oa) * al);
    cx.drawImage(j.dib.get(j.orden[b.i]).c, -r, -r, 2 * r, 2 * r);
    cx.restore();
    cx.drawImage(j.brillo, x - r, y - r, 2 * r, 2 * r);
  }
  if (T.y + T.R + 60 > y0) tamborFrente(cx, j, disco);
  const b = j.gano || sim.lider;
  if (sim.tAbre >= 0 && b.y > T.y + T.R + 40) {
    const x = b.ox + (b.x - b.ox) * al,
      y = b.oy + (b.y - b.oy) * al,
      u = 1 / k,
      n = j.orden[b.i];
    cx.font = `700 ${20 * u}px ${TIT}`;
    let s = n.nombre;
    while (s.length > 4 && cx.measureText(s).width > 300 * u) s = s.slice(0, -2).trimEnd() + "…";
    const w = cx.measureText(s).width + 26 * u,
      h = 34 * u,
      X = Math.min(x1 - w / 2 - 8 * u, Math.max(x0 + w / 2 + 8 * u, x)),
      Y = y - r - 14 * u - h;
    cx.fillStyle = "#24262C";
    cx.strokeStyle = "#fff";
    cx.lineWidth = 2.5 * u;
    cx.beginPath();
    cx.roundRect(X - w / 2, Y, w, h, h / 2);
    cx.fill();
    cx.stroke();
    cx.beginPath();
    cx.moveTo(x - 7 * u, Y + h);
    cx.lineTo(x, Y + h + 9 * u);
    cx.lineTo(x + 7 * u, Y + h);
    cx.fill();
    cx.fillStyle = "#fff";
    cx.textAlign = "center";
    cx.textBaseline = "middle";
    cx.fillText(s, X, Y + h / 2 + u);
  }
}

function tamborAtras(cx, j, disco, capsula, letrero) {
  const T = Motor.TAMBOR;
  cx.fillStyle = "rgba(70,0,10,.28)";
  disco(T.x + 14, T.y + 24, T.R + 22);
  cx.fillStyle = "#24262C";
  for (const s of [-1, 1]) {
    cx.beginPath();
    cx.moveTo(T.x + s * 300, T.y - 40);
    cx.lineTo(T.x + s * 372, T.y - 40);
    cx.lineTo(T.x + s * 470, T.y + 460);
    cx.lineTo(T.x + s * 380, T.y + 460);
    cx.fill();
  }
  cx.fillStyle = "#8C0E1C";
  disco(T.x, T.y, T.R);
  cx.save();
  cx.beginPath();
  cx.arc(T.x, T.y, T.R, 0, 7);
  cx.clip();
  letrero("BNI", T.y - 50, "#A51526", 430, 600, 210);
  letrero("CONCORDIA", T.y + 120, "#A51526", 470, 600, 120);
  cx.restore();
  cx.strokeStyle = "#fff";
  for (const p of j.sim.palas) capsula(p);
}

function tamborFrente(cx, j, disco) {
  const T = Motor.TAMBOR,
    a = j.sim.apertura,
    p = T.puerta,
    m = Math.PI / 2;
  cx.lineCap = "butt";
  cx.strokeStyle = "#fff";
  cx.lineWidth = 24;
  cx.beginPath();
  cx.arc(T.x, T.y, T.R + 4, m + p, m - p + 2 * Math.PI);
  cx.stroke();
  cx.fillStyle = "#CF2030";
  for (let i = 0; i < 20; i++) {
    const g = j.sim.giro + (i * Math.PI) / 10;
    let q = (g - m) % (2 * Math.PI);
    if (q > Math.PI) q -= 2 * Math.PI;
    if (q < -Math.PI) q += 2 * Math.PI;
    if (Math.abs(q) > p + 0.04) disco(T.x + Math.cos(g) * (T.R + 4), T.y + Math.sin(g) * (T.R + 4), 5);
  }
  cx.strokeStyle = "#24262C";
  cx.lineWidth = 30;
  for (const s of [-1, 1]) {
    const u = m + s * a,
      v = m + s * (a + p);
    cx.beginPath();
    cx.arc(T.x, T.y, T.R + 4, Math.min(u, v), Math.max(u, v));
    cx.stroke();
  }
  cx.lineCap = "round";
  cx.strokeStyle = "rgba(255,255,255,.35)";
  cx.lineWidth = 12;
  cx.beginPath();
  cx.arc(T.x, T.y, T.R - 34, 3.5, 4.3);
  cx.stroke();
  cx.beginPath();
  cx.arc(T.x, T.y, T.R - 34, 4.42, 4.5);
  cx.stroke();
}

export function lanzarConfeti(canvas, sigue) {
  const x = canvas.getContext("2d");
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  const col = ["#fff", "#FFC83D", "#24262C", "#FF8A94", "#fff"];
  const p = Array.from({ length: 190 }, (_, i) => ({
    x: Math.random() * canvas.width,
    y: -Math.random() * canvas.height * 1.3 - 20,
    v: 170 + Math.random() * 230,
    f: Math.random() * 6,
    a: 7 + Math.random() * 9,
    c: col[i % 5],
  }));
  let u = 0;
  requestAnimationFrame(function paso(t) {
    if (!sigue()) {
      x.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    const dt = u ? Math.min(0.05, (t - u) / 1000) : 0;
    u = t;
    x.clearRect(0, 0, canvas.width, canvas.height);
    for (const q of p) {
      q.y += q.v * dt;
      q.f += dt * 4;
      if (q.y > canvas.height + 20) {
        q.y = -20;
        q.x = Math.random() * canvas.width;
      }
      x.save();
      x.translate(q.x + Math.sin(q.f * 0.6) * 26, q.y);
      x.rotate(q.f * 0.5);
      x.scale(1, Math.cos(q.f));
      x.fillStyle = q.c;
      x.fillRect(-q.a / 2, -q.a * 0.8, q.a, q.a * 1.6);
      x.restore();
    }
    requestAnimationFrame(paso);
  });
}
