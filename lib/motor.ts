// @ts-nocheck
/* Motor: física y pista. No conoce nombres ni logos: solo bolas numeradas e idénticas. */
export const Motor = (function () {
  const W = 1200, G = 720, DT = 1 / 240, CELDA = 160;
  const TAMBOR = { x: 600, y: 430, R: 330, g: 9, puerta: 0.52 };

  function azar(semilla) {
    let s = semilla >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /* Entero uniforme en [0, n) con el generador criptográfico, sin sesgo de módulo. */
  function entero(n) {
    const lim = Math.floor(4294967296 / n) * n, b = new Uint32Array(1);
    do { crypto.getRandomValues(b); } while (b[0] >= lim);
    return b[0] % n;
  }
  function revolver(lista) {
    const a = lista.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = entero(i + 1), x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }
  const acota = (v, a, b) => v < a ? a : v > b ? b : v;
  const radio = n => acota(Math.sqrt(0.28 * TAMBOR.R * TAMBOR.R / n), 19, 36);

  /* ---------- pista ---------- */
  function Pista(r, rnd) {
    const p = { col: [], mov: [], tramos: [], cubos: [], solidos: [], r };
    const pon = (c, y0, y1) => { c.golpe = -9; c.y0 = y0; c.y1 = y1; p.col.push(c); return c; };
    p.clavo = (x, y, rr, o) => pon(Object.assign({ k: 'c', x, y, r: rr, e: .5, mu: .1, tipo: 'clavo' }, o), y - rr, y + rr);
    p.barra = (ax, ay, bx, by, rr, o) => pon(Object.assign({ k: 's', ax, ay, bx, by, r: rr, e: .25, mu: .35, tipo: 'rampa' }, o),
      Math.min(ay, by) - rr, Math.max(ay, by) + rr);
    /* Molino: barras que giran sobre un eje. */
    p.molino = (x, y, L, brazos, om, media, fase) => {
      const g = { x, y, L, om, barras: [] };
      for (let i = 0; i < brazos; i++) {
        g.barras.push(pon({ k: 's', ax: x, ay: y, bx: x, by: y, r: 9, e: .35, mu: .2, tipo: 'aspa', om, px: x, py: y }, y - L - 9, y + L + 9));
      }
      const paso = (media ? Math.PI : 2 * Math.PI) / brazos;
      p.mov.push(t => {
        g.barras.forEach((b, i) => {
          const a = fase + om * t + i * paso, c = Math.cos(a) * L, s = Math.sin(a) * L;
          b.bx = x + c; b.by = y + s;
          if (media) { b.ax = x - c; b.ay = y - s; }
        });
      });
      pon({ k: 'c', x, y, r: 18, e: .4, mu: .1, tipo: 'eje' }, y - 18, y + 18);
    };
    p.martillo = (x, y, L, amp, w, fase) => {
      const rr = 54, y1 = y + L + rr;
      const palo = pon({ k: 's', ax: x, ay: y, bx: x, by: y, r: 5, e: .3, mu: .1, tipo: 'palo', om: 0, px: x, py: y }, y - 5, y1);
      const maza = pon({ k: 'c', x, y, r: rr, e: .6, mu: .1, tipo: 'maza', om: 0, px: x, py: y }, y, y1);
      p.mov.push(t => {
        const a = amp * Math.sin(w * t + fase), da = amp * w * Math.cos(w * t + fase);
        maza.x = palo.bx = x + Math.sin(a) * L; maza.y = palo.by = y + Math.cos(a) * L;
        palo.om = maza.om = -da;
      });
    };
    p.compuerta = (y, hueco, w, fase) => {
      const izq = pon({ k: 's', ax: -1500, ay: y, bx: 0, by: y, r: 11, e: .2, mu: .12, tipo: 'compuerta', vx: 0 }, y - 11, y + 11);
      const der = pon({ k: 's', ax: 0, ay: y, bx: 2700, by: y, r: 11, e: .2, mu: .12, tipo: 'compuerta', vx: 0 }, y - 11, y + 11);
      const amp = W / 2 - hueco / 2 - 12;
      p.mov.push(t => {
        const c = W / 2 + amp * Math.sin(w * t + fase), v = amp * w * Math.cos(w * t + fase);
        izq.bx = c - hueco / 2 - 11; der.ax = c + hueco / 2 + 11; izq.vx = der.vx = v;
      });
    };
    p.cuna = (y, ancho, alto) => {
      p.barra(0, y - alto, ancho, y, 8, { tipo: 'cuna' }); p.barra(ancho, y, 0, y + alto, 8, { tipo: 'cuna' });
      p.barra(W, y - alto, W - ancho, y, 8, { tipo: 'cuna' }); p.barra(W - ancho, y, W, y + alto, 8, { tipo: 'cuna' });
      p.solidos.push([[0, y - alto], [ancho, y], [0, y + alto]], [[W, y - alto], [W - ancho, y], [W, y + alto]]);
    };
    p.cerrar = () => {
      for (const c of p.col) for (let i = Math.floor((c.y0 - 4) / CELDA); i <= Math.floor((c.y1 + 4) / CELDA); i++) (p.cubos[i] || (p.cubos[i] = [])).push(c);
    };
    return p;
  }

  const TRAMOS = {
    clavos: { nombre: 'Clavos', arma(p, y, r) {
      const cols = acota(Math.floor(W / (4 * r + 36)), 6, 9), dx = W / cols, dy = Math.max(94, dx * .6), filas = Math.round(760 / dy);
      for (let f = 0; f < filas; f++) for (let i = 0; i <= cols - f % 2; i++) p.clavo(i * dx + (f % 2 ? dx / 2 : 0), y + 80 + f * dy, 13);
      return 80 + (filas - 1) * dy + 80;
    } },
    toboganes: { nombre: 'Toboganes', arma(p, y, r, rnd) {
      const salida = 200, caida = 235, hueco = 2 * r + 58; let yy = y + 60, lado = rnd() < .5;
      const X = x => lado ? W - x : x;
      for (let i = 0; i < 3; i++) {
        const largo = W - salida, c = largo * (.32 + .4 * rnd()), Y = x => yy + caida * x / largo;
        p.barra(X(-20), Y(-20), X(c - hueco / 2), Y(c - hueco / 2), 9);
        p.barra(X(c + hueco / 2), Y(c + hueco / 2), X(largo), Y(largo), 9);
        yy += caida + 2 * r + 46; lado = !lado;
      }
      return yy - y + 20;
    } },
    molinos: { nombre: 'Molinos', arma(p, y, r, rnd) {
      const s = rnd() < .5 ? 1 : -1;
      [[220, 600, 980], [410, 790], [220, 600, 980]].forEach((fila, f) => {
        const yy = y + 175 + f * 292;
        fila.forEach((x, i) => p.molino(x, yy, 130, 2, s * ((i + f) % 2 ? -1 : 1) * (1.3 + rnd() * .9), true, rnd() * 6));
        if (f === 1) p.cuna(yy, 90, 70);
      });
      return 175 + 584 + 190;
    } },
    rebotes: { nombre: 'Rebotes', arma(p, y, r, rnd) {
      [[205, 600, 995], [400, 800], [205, 600, 995]].forEach((fila, f) => fila.forEach(x =>
        p.clavo(x + (rnd() - .5) * 40, y + 130 + f * 235 + (rnd() - .5) * 30, 42 + rnd() * 16, { tipo: 'rebote', e: .9, empuje: 400 })));
      return 130 + 470 + 150;
    } },
    compuertas: { nombre: 'Compuertas', arma(p, y, r, rnd) {
      for (let i = 0; i < 3; i++) p.compuerta(y + 150 + i * 235, 2 * r + 120, (rnd() < .5 ? -1 : 1) * (.7 + rnd() * .25), rnd() * 6);
      return 150 + 470 + 150;
    } },
    martillos: { nombre: 'Martillos', arma(p, y, r, rnd) {
      [[330, 870], [600], [330, 870]].forEach((fila, f) => {
        const yy = y + 50 + f * 335;
        fila.forEach(x => p.martillo(x, yy, 225, fila.length > 1 ? .72 : 1.05, 1.55 + rnd() * .5, rnd() * 6));
        if (f === 1) p.cuna(yy + 170, 120, 80);
      });
      return 50 + 670 + 320;
    } },
  };
  const LARGOS = { corta: 3, media: 6, larga: 10 };
  const COLORES = { 3: ['claro', 'tinta', 'claro'], 6: ['claro', 'tinta', 'rojo', 'tinta', 'claro', 'tinta'], 10: ['claro', 'tinta', 'rojo', 'claro', 'tinta', 'rojo', 'claro', 'tinta', 'rojo', 'claro'] };

  function elegirTramos(cuantos, rnd) {
    const nombres = Object.keys(TRAMOS), sal = []; let bolsa = [];
    while (sal.length < cuantos) {
      if (!bolsa.length) { bolsa = nombres.slice(); for (let i = bolsa.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [bolsa[i], bolsa[j]] = [bolsa[j], bolsa[i]]; } if (bolsa[bolsa.length - 1] === sal[sal.length - 1]) bolsa.unshift(bolsa.pop()); }
      sal.push(bolsa.pop());
    }
    return sal;
  }

  function crear(op) {
    const n = op.n, rnd = azar(op.semilla), r = radio(n), r2 = 2 * r;
    const pista = Pista(r, rnd);
    let y = TAMBOR.y + TAMBOR.R + 130;
    pista.tramos.push({ nombre: '', y0: -2000, y1: y, color: 'rojo', tipo: 'tambor' });
    const cuantos = LARGOS[op.duracion] || 6;
    elegirTramos(cuantos, rnd).forEach((t, i) => {
      const alto = TRAMOS[t].arma(pista, y, r, rnd);
      pista.tramos.push({ nombre: TRAMOS[t].nombre, y0: y, y1: y + alto, color: COLORES[cuantos][i], tipo: t });
      y += alto;
    });
    /* Final: embudo, molinete y meta. */
    const F = { y, garganta: y + 380, x0: 450, x1: 750, molinete: y + 520, meta: y + 830, fondo: y + 870 };
    pista.barra(-20, y + 40 - 15, F.x0, F.garganta, 9, { tipo: 'embudo', mu: .2 });
    pista.barra(W + 20, y + 40 - 15, F.x1, F.garganta, 9, { tipo: 'embudo', mu: .2 });
    pista.barra(F.x0, F.garganta, F.x0, F.fondo, 9, { tipo: 'embudo', mu: .05 });
    pista.barra(F.x1, F.garganta, F.x1, F.fondo, 9, { tipo: 'embudo', mu: .05 });
    pista.solidos.push([[0, y + 40], [F.x0, F.garganta], [F.x0, F.fondo], [0, F.fondo]], [[W, y + 40], [F.x1, F.garganta], [F.x1, F.fondo], [W, F.fondo]]);
    pista.molino(600, F.molinete, 56, 3, (rnd() < .5 ? 1 : -1) * 2, false, rnd() * 6);
    pista.tramos.push({ nombre: 'Meta', y0: y, y1: y + 4000, color: 'rojo', tipo: 'meta' });
    pista.final = F; pista.meta = F.meta;
    pista.cerrar();

    /* Bolas acomodadas dentro del tambor. */
    const bolas = [], sitios = [], lim = TAMBOR.R - r - 14;
    for (let f = 0, yy = lim; yy > -lim; yy -= r2 * .88, f++) for (let x = -lim + (f % 2 ? r : 0); x <= lim; x += r2 + 1) if (x * x + yy * yy < lim * lim) sitios.push([x, yy]);
    for (let i = 0; i < n; i++) {
      const s = sitios[i % sitios.length], X = TAMBOR.x + s[0] + (rnd() - .5) * 2, Y = TAMBOR.y + s[1] + (rnd() - .5) * 2;
      bolas.push({ i, x: X, y: Y, ox: X, oy: Y, vx: (rnd() - .5) * 80, vy: 0, a: 0, oa: 0, w: 0, mejor: 0, tMejor: 0, fant: 0, fin: 0, fuera: false });
    }
    const orden = bolas.slice();
    const palas = []; for (let i = 0; i < 5; i++) palas.push({ k: 's', ax: 0, ay: 0, bx: 0, by: 0, r: 7, e: .1, mu: .4, tipo: 'pala', px: TAMBOR.x, py: TAMBOR.y, om: 0 });
    const filo = [{ k: 'c', x: 0, y: 0, r: TAMBOR.g, e: .2, mu: .1, tipo: 'filo' }, { k: 'c', x: 0, y: 0, r: TAMBOR.g, e: .2, mu: .1, tipo: 'filo' }];
    const casco = { k: 'c', r: 0, e: .2, mu: .5, tipo: 'casco', px: TAMBOR.x, py: TAMBOR.y, om: 0 };

    const sim = { n, r, t: 0, bolas, pista, palas, giro: 0, om: 0, apertura: 0, tAbre: -1, eventos: [], llegadas: [], lider: bolas[0] };
    sim.abrir = () => { if (sim.tAbre < 0) sim.tAbre = sim.t; };

    /* Contacto de una bola con un obstáculo. n apunta del obstáculo a la bola. */
    function choque(b, nx, ny, pen, c, cx, cy) {
      b.x += nx * pen; b.y += ny * pen;
      let sx = c.vx || 0, sy = 0;
      if (c.om) { sx += -c.om * (cy - c.py); sy += c.om * (cx - c.px); }
      const vn = (b.vx - sx) * nx + (b.vy - sy) * ny;
      if (vn >= 0) return;
      const e = vn < -70 ? c.e : 0;
      let jn = -(1 + e) * vn;
      if (c.empuje && vn < -20) jn = Math.max(jn, c.empuje - vn);
      b.vx += jn * nx; b.vy += jn * ny;
      const tx = -ny, ty = nx, u = (b.vx - sx) * tx + (b.vy - sy) * ty - b.w * r, m = c.mu * jn, j = acota(-u / 3, -m, m);
      b.vx += j * tx; b.vy += j * ty; b.w -= 2 * j / r;
      if (vn < -110) { if (c.golpe !== undefined) c.golpe = sim.t; if (sim.eventos.length < 60) sim.eventos.push({ tipo: c.tipo, x: cx, y: cy, v: -vn }); }
    }
    function contra(b, c) {
      let cx, cy;
      if (c.k === 'c') { cx = c.x; cy = c.y; }
      else {
        const dx = c.bx - c.ax, dy = c.by - c.ay, L = dx * dx + dy * dy;
        const t = L ? acota(((b.x - c.ax) * dx + (b.y - c.ay) * dy) / L, 0, 1) : 0;
        cx = c.ax + dx * t; cy = c.ay + dy * t;
      }
      const ex = b.x - cx, ey = b.y - cy, R = r + c.r, d2 = ex * ex + ey * ey;
      if (d2 >= R * R) return;
      const d = Math.sqrt(d2) || 1e-6;
      choque(b, ex / d, ey / d, R - d, c, cx + ex / d * c.r, cy + ey / d * c.r);
    }
    function tambor(b) {
      const dx = b.x - TAMBOR.x, dy = b.y - TAMBOR.y, d = Math.hypot(dx, dy);
      if (d > TAMBOR.R + r + 20) return;
      for (const p of palas) contra(b, p);
      let a = Math.atan2(dy, dx) - Math.PI / 2; if (a < -Math.PI) a += 2 * Math.PI;
      if (sim.apertura > 0 && Math.abs(a) < sim.apertura) { contra(b, filo[0]); contra(b, filo[1]); return; }
      const dentro = d < TAMBOR.R, hol = r + TAMBOR.g;
      if (dentro) { const pen = d + hol - TAMBOR.R; if (pen > 0) choque(b, -dx / d, -dy / d, pen, casco, b.x + dx / d * r, b.y + dy / d * r); }
      else { const pen = TAMBOR.R + hol - d; if (pen > 0) choque(b, dx / d, dy / d, pen, casco, b.x - dx / d * r, b.y - dy / d * r); }
    }

    sim.paso = function () {
      const t = sim.t += DT;
      for (const f of pista.mov) f(t);
      const omMeta = sim.tAbre < 0 ? 1.2 : .7; sim.om += (omMeta - sim.om) * DT * 1.5; sim.giro += sim.om * DT;
      casco.om = sim.om;
      if (sim.tAbre >= 0) sim.apertura = Math.min(TAMBOR.puerta, (t - sim.tAbre) * 1.4);
      palas.forEach((p, i) => { const a = sim.giro + i * Math.PI * 2 / 5, c = Math.cos(a), s = Math.sin(a); p.om = sim.om; p.ax = TAMBOR.x + c * (TAMBOR.R - 105); p.ay = TAMBOR.y + s * (TAMBOR.R - 105); p.bx = TAMBOR.x + c * (TAMBOR.R - 16); p.by = TAMBOR.y + s * (TAMBOR.R - 16); });
      filo.forEach((f, i) => { const a = Math.PI / 2 + (i ? 1 : -1) * sim.apertura; f.x = TAMBOR.x + Math.cos(a) * TAMBOR.R; f.y = TAMBOR.y + Math.sin(a) * TAMBOR.R; });

      const ly = sim.lider.y;
      for (const b of bolas) {
        if (b.fuera) continue;
        b.ox = b.x; b.oy = b.y; b.oa = b.a;
        /* Las que van atrás caen un poco más rápido: mantiene la carrera apretada. Igual para todas. */
        const atras = acota((ly - b.y) / 900, 0, 1), vmax = 400 + 520 * atras;
        b.vy += G * (1 + .7 * atras) * DT;
        b.w += (-9 * Math.sin(b.a) - 1.1 * b.w) * DT;
        const v = Math.hypot(b.vx, b.vy); if (v > vmax) { const k = 1 - (1 - vmax / v) * .12; b.vx *= k; b.vy *= k; }
        b.x += b.vx * DT; b.y += b.vy * DT; b.a += b.w * DT;
      }
      for (let i = 1; i < orden.length; i++) { const b = orden[i]; let j = i - 1; while (j >= 0 && orden[j].y > b.y) { orden[j + 1] = orden[j]; j--; } orden[j + 1] = b; }
      for (let it = 0; it < 2; it++) {
        for (let i = 0; i < orden.length; i++) {
          const a = orden[i]; if (a.fuera) continue;
          for (let k = i + 1; k < orden.length; k++) {
            const b = orden[k], dy = b.y - a.y; if (dy > r2 + 8) break;
            if (b.fuera) continue;
            const dx = b.x - a.x, d2 = dx * dx + dy * dy; if (d2 >= r2 * r2) continue;
            const d = Math.sqrt(d2) || 1e-6, nx = d > 1e-5 ? dx / d : 1, ny = dy / d, pen = (r2 - d) * .48;
            a.x -= nx * pen; a.y -= ny * pen; b.x += nx * pen; b.y += ny * pen;
            const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (vn >= 0) continue;
            const j = -(1 + (vn < -70 ? .4 : 0)) * vn / 2;
            a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny;
            const u = (b.vx - a.vx) * -ny + (b.vy - a.vy) * nx - (a.w + b.w) * r, f = acota(-u / 6, -.1 * j, .1 * j);
            a.vx += f * ny; a.vy -= f * nx; b.vx -= f * ny; b.vy += f * nx; a.w -= 2 * f / r; b.w -= 2 * f / r;
            if (vn < -260 && sim.eventos.length < 60) sim.eventos.push({ tipo: 'bola', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: -vn });
          }
        }
        for (const b of bolas) {
          if (b.fuera) continue;
          if (b.fant < t) {
            if (b.y < TAMBOR.y + TAMBOR.R + r + 20) tambor(b);
            const q = pista.cubos, i0 = Math.max(0, Math.floor((b.y - r) / CELDA)), i1 = Math.floor((b.y + r) / CELDA);
            for (let i = i0; i <= i1; i++) if (q[i]) for (const c of q[i]) contra(b, c);
          }
          if (b.x < r) { b.x = r; if (b.vx < 0) b.vx *= -.45; } else if (b.x > W - r) { b.x = W - r; if (b.vx > 0) b.vx *= -.45; }
        }
      }
      let lider = null;
      for (const b of bolas) {
        if (b.fuera) continue;
        if (!b.fin && b.y >= pista.meta) { b.fin = t; sim.llegadas.push(b); }
        if (b.y > pista.meta + 1500) { b.fuera = true; continue; }
        if (!lider || b.y > lider.y) lider = b;
        if (sim.tAbre < 0) { b.tMejor = t; continue; }
        if (b.y > b.mejor + 14) { b.mejor = b.y; b.tMejor = t; b.atasco = 0; }
        else if (t - b.tMejor > 4.5) { /* empujoncito si se atora */
          b.atasco = (b.atasco || 0) + 1; b.tMejor = t - 3;
          b.vx += (rnd() - .5) * 700; b.vy -= 220 * rnd();
          if (b.atasco % 7 === 0) b.fant = t + .25;
        }
      }
      if (lider) sim.lider = lider;
    };
    return sim;
  }
  return { W, DT, TAMBOR, crear, revolver, entero, radio, LARGOS };
})();
