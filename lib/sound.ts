type EventoGolpe = { tipo: string; x: number; y: number; v: number };

export const Son = {
  c: null as AudioContext | null,
  s: null as GainNode | null,
  rb: null as AudioBuffer | null,
  si: true,
  ult: 0,
  listo() {
    if (!this.c) {
      const A = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!A) return;
      this.c = new A();
      const k = this.c.createDynamicsCompressor();
      this.s = this.c.createGain();
      this.s.gain.value = 0.7;
      this.s.connect(k);
      k.connect(this.c.destination);
      const b = (this.rb = this.c.createBuffer(1, this.c.sampleRate, this.c.sampleRate));
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    void this.c.resume();
  },
  tono(f: number, dur: number, vol: number, tipo: OscillatorType = "sine", a = 0, hasta?: number) {
    if (!this.c || !this.s || !this.si) return;
    const t = this.c.currentTime + a;
    const o = this.c.createOscillator();
    const g = this.c.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(f, t);
    if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.s);
    o.start(t);
    o.stop(t + dur + 0.02);
  },
  ruido(dur: number, vol: number, fc: number, a = 0) {
    if (!this.c || !this.s || !this.rb || !this.si) return;
    const t = this.c.currentTime + a;
    const o = this.c.createBufferSource();
    const g = this.c.createGain();
    const q = this.c.createBiquadFilter();
    o.buffer = this.rb;
    q.type = "bandpass";
    q.frequency.value = fc;
    q.Q.value = 0.8;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(q);
    q.connect(g);
    g.connect(this.s);
    o.start(t, Math.random() * 0.5);
    o.stop(t + dur);
  },
  golpe(e: EventoGolpe) {
    const ya = performance.now();
    if (ya - this.ult < 34) return;
    this.ult = ya;
    const v = Math.min(1, e.v / 600);
    const esc = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
    if (e.tipo === "clavo")
      this.tono(523 * 2 ** (esc[Math.min(9, Math.floor(e.x / 120))] / 12), 0.22, 0.1 + 0.12 * v, "triangle");
    else if (e.tipo === "rebote") this.tono(190, 0.22, 0.34, "sine", 0, 520);
    else if (e.tipo === "maza") {
      this.tono(150, 0.18, 0.35, "triangle", 0, 70);
      this.ruido(0.05, 0.14, 900);
    } else this.ruido(0.045, 0.07 + 0.16 * v, e.tipo === "bola" ? 2300 : 1100);
  },
  fanfarria() {
    (
      [
        [523, 0],
        [659, 0.13],
        [784, 0.26],
        [1047, 0.42],
        [784, 0.62],
        [1047, 0.75],
      ] as const
    ).forEach(([f, a]) => {
      this.tono(f, 0.55, 0.2, "triangle", a);
      this.tono(f / 2, 0.55, 0.14, "sawtooth", a);
    });
    [1047, 1319, 1568].forEach((f) => this.tono(f, 2, 0.12, "triangle", 0.92));
    this.ruido(1.6, 0.3, 6500, 0.92);
  },
};
