// Figura animata degli esercizi: uno scheletro con ossa di lunghezza fissa e appoggi
// fermi (cinematica inversa), disegnato in SVG. Nessuna libreria, nessun dato esterno:
// le stringhe SVG nascono solo da questo file. Misure controllate in figure.test.ts.
// n nome, c indicazione, a attrezzo, f posa nel tempo (secondi), v disegno libero
// (volto, respiro), p sfondo, x oggetto che si muove (corda, manubri, elastico).
type P = number[];
/** h bacino, s spalle, a mani, f caviglie ([dietro, davanti]); e/k verso di gomiti e ginocchia. */
export type Posa = {
  h: P;
  s: P;
  a: P[];
  f: P[];
  e: number[];
  k: number[];
  hw: number;
  sw: number;
  hd: P | null;
  c: number;
  fr?: number;
  kn?: P[];
  to?: P[];
  pf?: number[];
  al?: number[];
  bk?: (boolean | number)[];
  lf?: number;
  ord?: number;
  ht?: number;
  back?: boolean | number;
  w?: number;
  z?: number;
  b?: number;
};
type Volto = {
  o?: number;
  g?: number;
  m?: number;
  w?: number;
  hi?: string;
  hand?: number;
  cr?: number;
  j?: number;
  k?: number;
  r?: number;
  x?: number;
  tg?: number;
  fist?: number;
  ar?: number[];
};
export type Movimento = {
  n: string;
  c: string;
  a: string;
  f?: (t: number) => Posa;
  v?: (t: number) => string;
  p?: string;
  x?: (q: Posa) => string;
};
/* ---------- figura: ossa di lunghezza fissa, appoggi fermi ---------- */
const PI = Math.PI,
  G = PI / 180,
  ARM = 23.5,
  LEG = 28.5,
  TR = 46,
  sin = Math.sin,
  cos = Math.cos,
  abs = Math.abs;
const ease = (u: number) => u * u * (3 - 2 * u),
  lerp = (a: number, b: number, u: number) => a + (b - a) * u,
  lp = (a: P, b: P, u: number): P => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
/* ciclo: va (a), tiene (b), torna (c), tiene (d). Le quote sommano a 1 */
const cyc = (t: number, T: number, a = 0.34, b = 0.12, c = 0.42) => {
  const x = (t % T) / T;
  return x < a ? ease(x / a) : x < a + b ? 1 : x < a + b + c ? 1 - ease((x - a - b) / c) : 0;
};
const sw = (t: number, T: number) => {
  const x = ((t % T) / T) * 4,
    f = (v: number) => ease(Math.min(1, v * 1.25));
  return x < 1 ? f(x) : x < 2 ? 1 - f(x - 1) : x < 3 ? -f(x - 2) : -1 + f(x - 3);
};
const pol = (p: P, r: number, d: number): P => [p[0] + r * cos(d * G), p[1] + r * sin(d * G)];
const up = (h: P, l: number): P => [h[0] + TR * sin(l * G), h[1] - TR * cos(l * G)],
  dn = (s: P, l: number): P => [s[0] - TR * sin(l * G), s[1] + TR * cos(l * G)];
function ik(a: P, b: P, l: number, s: number): [P, P] {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  let d = Math.hypot(dx, dy) || 0.1;
  const ux = dx / d,
    uy = dy / d;
  d = Math.min(d, 2 * l - 0.01);
  const h = Math.sqrt(Math.max(0, l * l - (d * d) / 4));
  return [
    [a[0] + (ux * d) / 2 - uy * h * s, a[1] + (uy * d) / 2 + ux * h * s],
    [a[0] + ux * d, a[1] + uy * d],
  ];
}
/* gamba per angoli: coscia e tibia, 0 = destra, 90 = giù */
const leg = (h: P, a: number, b: number): [P, P] => {
  const k = pol(h, LEG, a);
  return [k, pol(k, LEG, b)];
};
const sh2 = (h: P, a: number, b: number, c: number, d: number) => {
  const x = leg(h, a, b),
    y = leg(h, c, d);
  return { kn: [x[0], y[0]], f: [x[1], y[1]] };
};
const F = (o: Partial<Posa>): Posa => ({
  h: [100, 104.3],
  s: [100, 58.3],
  a: [
    [81, 104],
    [119, 104],
  ],
  f: [
    [91, 161],
    [109, 161],
  ],
  e: [1, -1],
  k: [1, -1],
  hw: 7,
  sw: 13,
  hd: [0, -19],
  c: 0,
  fr: 1,
  ...o,
});
const S = (o: Partial<Posa>): Posa => ({
  h: [100, 104],
  s: [100, 58],
  a: [
    [99, 104],
    [103, 104],
  ],
  f: [
    [99, 161],
    [102, 161],
  ],
  e: [1, 1],
  k: [-1, -1],
  hw: 0,
  sw: 0,
  hd: null,
  c: 0,
  ...o,
});
const floor = '<path d="M8 169H192" stroke="var(--app-hairline)" stroke-width="3"/>',
  mat = '<path d="M10 169.5H190" stroke="var(--fig-2)" stroke-width="5" opacity=".5"/>',
  bar = '<path d="M40 12H160" stroke="var(--fig-oggetto)" stroke-width="5"/>',
  wall = '<path d="M160 20V169" stroke="var(--fig-oggetto)" stroke-width="5"/>' + floor;
const db = (...[x, y]: number[]) =>
  `<path d="M${x - 9} ${y}h18" stroke="var(--fig-oggetto)" stroke-width="4"/><path d="M${x - 9} ${y - 5}v10M${x + 9} ${y - 5}v10" stroke="var(--fig-oggetto)" stroke-width="6"/>`;
const el = (x: number, y: number, a: P) => `<path d="M${x} ${y}L${a[0]} ${a[1]}" stroke="var(--entrata)" stroke-width="3.5"/>`;
/* corpo in linea (plank, push up): piede fermo, spalla all'altezza y */
const line = (fx: number, fy: number, y: number) => {
  const R = 2 * LEG + TR - 0.6,
    x = fx + Math.sqrt(R * R - (fy - y) ** 2),
    s = [x, y];
  return {
    s,
    h: lp(s, [fx, fy], TR / R),
    f: [
      [fx, fy],
      [fx + 1, fy],
    ],
  };
};
const quad = (o: Partial<Posa>) =>
  S({
    h: [72, 133],
    s: [115, 117],
    a: [
      [114, 163],
      [117, 163],
    ],
    f: [
      [43.6, 161.5],
      [43.6, 161.5],
    ],
    pf: [1, 1],
    hd: [17, -8],
    ...o,
  });
const sup = (l = 0) => {
  const h = [112, 158.5];
  return { h, s: [h[0] - TR * cos(l * G), h[1] - TR * sin(l * G)] };
};
/* braccio che gira verso chi guarda: si accorcia in prospettiva */
const turn = (s: P, a: number, sd: number) => {
  const k = cos(a * G),
    p = sin(a * G),
    b = [s[0] + sd * (1 - p) * 6 + 9 * p, s[1] - 46 * k];
  return { p: b, l: Math.max(9, Math.hypot(b[0] - s[0], b[1] - s[1]) / 2 + 0.6) };
};
const sit = (t: number, u: number) => {
  const b = sin(t * 0.9);
  return F({
    h: [100, 142],
    s: [100, 96.5 - b * 0.9],
    sw: 13 + 0.5 * b,
    hd: [0, -19],
    lf: 1,
    back: 1,
    b,
    a: [lp([73, 139], [74, 54], u), lp([127, 139], [126, 54], u)],
    kn: [
      [65, 155],
      [135, 155],
    ],
    f: [
      [97, 163],
      [103, 161],
    ],
    e: [1, -1],
  });
};
const halo = (q: Posa) =>
  `<circle cx="100" cy="100" r="${r1(66 + 7 * q.b!)}" fill="var(--fig)" opacity=".1"/><circle cx="100" cy="100" r="${r1(50 + 5 * q.b!)}" fill="var(--fig)" opacity=".12"/>`;
export const MOVIMENTI: Record<string, Movimento> = {
  collo: {
    n: "Mobilità del collo",
    c: "Inclina l'orecchio verso la spalla, lento. Spalle ferme.",
    a: "Niente",
    f: (t) => {
      const a = 27 * sw(t, 7);
      return F({ hd: [19 * sin(a * G), -19 * cos(a * G)] });
    },
    p: floor,
  },
  spalle: {
    n: "Rotazioni delle spalle",
    c: "Cerchi ampi a braccia tese. A metà tempo cambia verso.",
    a: "Niente",
    f: (t) => {
      const w = t * 110;
      return S({ a: [pol([100, 58], 46.5, 78 - w), pol([100, 58], 46.5, 90 - w)] });
    },
    p: floor,
  },
  polsi: {
    n: "Polsi e gomiti",
    c: "Mani intrecciate davanti al petto, ruota i polsi.",
    a: "Niente",
    f: (t) => {
      const x = 5 * cos(t * 3),
        y = 4 * sin(t * 3);
      return F({
        a: [
          [96 + x, 86 + y],
          [104 + x, 86 + y],
        ],
      });
    },
    p: floor,
  },
  anche: {
    n: "Cerchi con le anche",
    c: "Mani sui fianchi, cerchi larghi nei due versi.",
    a: "Niente",
    f: (t) => {
      const x = 10 * cos(t * 2),
        y = 2 * sin(t * 2),
        h = [100 + x, 111 + y];
      return F({
        h,
        s: [100 - x * 0.25, 65 + y * 0.5],
        a: [
          [h[0] - 11, h[1] - 4],
          [h[0] + 11, h[1] - 4],
        ],
        f: [
          [86, 161],
          [114, 161],
        ],
      });
    },
    p: floor,
  },
  gambe: {
    n: "Ginocchia e caviglie",
    c: "Piega le ginocchia, poi sali sulle punte.",
    a: "Niente",
    f: (t) => {
      const v = sw(t, 4.4),
        d = Math.max(0, v),
        u = Math.max(0, -v),
        h = [100 - 9 * d + 1 * u, 104 + 16 * d - 8 * u],
        s = up(h, 20 * d);
      return S({
        h,
        s,
        a: [
          [s[0] + 6 + 26 * d, s[1] + 44 - 14 * d],
          [s[0] + 9 + 26 * d, s[1] + 44 - 14 * d],
        ],
        f: [
          [100, 161 - 8 * u],
          [102, 161 - 8 * u],
        ],
        to: [
          [110, 163.5],
          [112, 163.5],
        ],
      });
    },
    p: floor,
  },
  catcow: {
    n: "Cat cow",
    c: "Inarca inspirando, incurva espirando. Mani e ginocchia ferme.",
    a: "Tappetino",
    f: (t) => {
      const u = cyc(t, 5, 0.4, 0.1, 0.4);
      return quad({ c: lerp(-9, 13, u), hd: lp([15, -12], [13, 12], u) });
    },
    p: mat,
  },
  squat: {
    n: "Squat a corpo libero",
    c: "Talloni a terra, petto alto, ginocchia in linea con i piedi.",
    a: "Niente",
    f: (t) => {
      const u = cyc(t, 3.2, 0.44, 0.1, 0.34),
        h = [100 - 23 * u, 104 + 37 * u],
        s = up(h, 36 * u);
      return S({ h, s, a: [pol(s, 45, 82 - 80 * u), pol(s, 45, 78 - 78 * u)] });
    },
    p: floor,
  },
  hang: {
    n: "Appeso alla sbarra",
    c: "Spalle attive, respira e lasciati allungare.",
    a: "Sbarra",
    f: (t) => {
      const x = sin(t * 1.5);
      return F({
        s: [100 + x, 56.5],
        h: [100 + 2.5 * x, 102.5],
        f: [
          [95 + 5 * x, 159.2],
          [105 + 5 * x, 159.2],
        ],
        a: [
          [80, 12],
          [120, 12],
        ],
        e: [-1, 1],
      });
    },
    p: bar,
  },
  corda: {
    n: "Corda",
    c: "Salti bassi, gira dai polsi. Se inciampi riparti subito.",
    a: "Corda",
    f: (t) => {
      const w = t * 2 * PI * 1.8,
        c = cos(w),
        j = 10 * Math.max(0, c) ** 0.8,
        b = 2 * Math.max(0, -c);
      return F({
        h: [100, 106 + b - j],
        s: [100, 60 + b - j],
        a: [
          [71 + 1.5 * sin(w), 97 + 2 * c - j * 0.6],
          [129 - 1.5 * sin(w), 97 + 2 * c - j * 0.6],
        ],
        f: [
          [94, 161 - j],
          [106, 161 - j],
        ],
        w,
        back: sin(w) > 0,
      });
    },
    p: floor,
    x: (q) => {
      const k = cos(q.w!),
        [l, r] = q.a,
        c = k > 0 ? 103 : 112,
        o = 8 * abs(sin(q.w!));
      return `<path d="M${l[0]} ${l[1]}C${l[0] - 22 + o} ${l[1] + c * k} ${r[0] + 22 - o} ${r[1] + c * k} ${r[0]} ${r[1]}" stroke="var(--fig-oggetto)" stroke-width="3" opacity="${q.back ? 0.6 : 1}"/>`;
    },
  },
  trazioni: {
    n: "Trazioni",
    c: "Petto verso la sbarra, scendi piano. Con l'elastico se serve.",
    a: "Sbarra",
    f: (t) => {
      const u = cyc(t, 3.6, 0.3, 0.1, 0.46),
        y = 56 - 31 * u;
      return F({
        a: [
          [72, 12],
          [128, 12],
        ],
        s: [100, y],
        h: [100, y + 46],
        f: [
          [96, y + 101],
          [104, y + 101],
        ],
        e: [-1, 1],
      });
    },
    p: bar,
  },
  dip: {
    n: "Dip alle parallele",
    c: "Gomiti indietro, scendi fino a 90 gradi.",
    a: "Parallele",
    f: (t) => {
      const u = cyc(t, 3.2, 0.44, 0.08, 0.34),
        l = 5 + 19 * u,
        s = [103 + 7 * u, 55 + 22 * u],
        h = dn(s, l);
      return S({
        s,
        h,
        a: [
          [99, 101],
          [102, 101],
        ],
        ...sh2(h, 100 - 4 * u, 172 - 6 * u, 96 - 4 * u, 168 - 6 * u),
      });
    },
    p: floor + '<path d="M50 104H150M58 104V169M142 104V169" stroke="var(--fig-oggetto)" stroke-width="5"/>',
  },
  goblet: {
    n: "Goblet squat",
    c: "Manubrio al petto, scendi tra le ginocchia.",
    a: "Manubri",
    f: (t) => {
      const u = cyc(t, 3.4, 0.44, 0.1, 0.34),
        h = [100 - 22 * u, 104 + 37 * u],
        s = up(h, 30 * u),
        m = [s[0] + 17, s[1] + 13];
      return S({ h, s, a: [m, [m[0] + 2, m[1] + 1]] });
    },
    p: floor,
    x: (q) => db(q.a[1][0] + 3, q.a[1][1]),
  },
  pushup: {
    n: "Push up",
    c: "Corpo in linea, addome stretto.",
    a: "Tappetino",
    f: (t) => {
      const u = cyc(t, 2.8, 0.44, 0.08, 0.34),
        b = line(36, 155, 117.5 + 31 * u);
      return S({
        ...b,
        a: [
          [130, 163],
          [133, 163],
        ],
      });
    },
    p: mat,
  },
  rematore: {
    n: "Rematore con manubrio",
    c: "Busto inclinato e schiena dritta, tira il gomito verso il fianco.",
    a: "Manubri",
    f: (t) => {
      const u = cyc(t, 2.8, 0.34, 0.12, 0.42),
        h = [81, 111],
        s = up(h, 62);
      return S({ h, s, a: [[118, 129], lp([s[0] + 1, s[1] + 46], [107, 112], u)] });
    },
    p: floor,
    x: (q) => db(...q.a[1]),
  },
  ginocchia: {
    n: "Ginocchia al petto alla sbarra",
    c: "Arrotola il bacino, senza dondolare.",
    a: "Sbarra",
    f: (t) => {
      const u = cyc(t, 3.2, 0.34, 0.12, 0.44),
        s = [100 - 2 * u, 58.5],
        h = dn(s, -9 * u);
      return S({
        a: [
          [99, 12],
          [102, 12],
        ],
        s,
        h,
        ht: 1,
        e: [-1, -1],
        c: 5 * u,
        ...sh2(h, 92 - 104 * u, 92 - 6 * u, 90 - 104 * u, 90 - 6 * u),
      });
    },
    p: bar,
  },
  crunch: {
    n: "Crunch",
    c: "Stacca solo le spalle, mento lontano dal petto. Espira salendo.",
    a: "Tappetino",
    f: (t) => {
      const u = cyc(t, 2.8, 0.34, 0.14, 0.42),
        b = sup(2 + 22 * u),
        s = b.s;
      return S({
        ...b,
        c: -6 * u,
        f: [
          [149, 161],
          [152, 161],
        ],
        hd: pol([0, 0], 18, 190 + 20 * u),
        a: [pol(s, 19, 215 + 18 * u), pol(s, 19, 205 + 18 * u)],
        e: [1, 1],
      });
    },
    p: mat,
  },
  inverso: {
    n: "Crunch inverso",
    c: "Ginocchia verso il petto, stacca il bacino e scendi lento.",
    a: "Tappetino",
    f: (t) => {
      const u = cyc(t, 3, 0.34, 0.12, 0.44),
        s = [66, 158.5],
        h = [66 + 46 * cos(13 * u * G), 158.5 - 46 * sin(13 * u * G)];
      return S({
        s,
        h,
        c: -5 * u,
        a: [
          [112, 163],
          [113, 163],
        ],
        hd: [-18, -2],
        ...sh2(h, -86 - 42 * u, 2 - 30 * u, -83 - 42 * u, 5 - 30 * u),
      });
    },
    p: mat,
  },
  gambesu: {
    n: "Alzate delle gambe",
    c: "Gambe unite, scendi solo finché la schiena resta a terra.",
    a: "Tappetino",
    f: (t) => {
      const u = cyc(t, 3.6, 0.36, 0.08, 0.48),
        b = sup(),
        a = -10 - 74 * u;
      return S({
        ...b,
        a: [
          [112, 163],
          [113, 163],
        ],
        hd: [-18, -2],
        ...sh2(b.h, a + 2, a + 5, a, a + 3),
      });
    },
    p: mat,
  },
  bici: {
    n: "Bicicletta",
    c: "Gomito verso il ginocchio opposto, lento. Spalle sempre staccate.",
    a: "Tappetino",
    f: (t) => {
      const v = sw(t, 4),
        A = (1 + v) / 2,
        B = 1 - A,
        b = sup(19 + 3 * abs(v)),
        s = b.s;
      return S({
        ...b,
        c: -5,
        hd: pol([0, 0], 18, 208),
        a: [pol(s, 19, 232 + 20 * B), pol(s, 19, 228 + 20 * A)],
        e: [1, 1],
        ...sh2(b.h, lerp(-14, -112, A), lerp(-10, 8, A), lerp(-14, -112, B), lerp(-10, 8, B)),
      });
    },
    p: mat,
  },
  deadbug: {
    n: "Dead bug",
    c: "Braccio e gamba opposti, schiena ferma a terra.",
    a: "Tappetino",
    f: (t) => {
      const v = sw(t, 6),
        A = Math.max(0, v),
        B = Math.max(0, -v),
        b = sup();
      return S({
        ...b,
        hd: [-18, -2],
        a: [pol(b.s, 46, -90 - 82 * A), pol(b.s, 46, -88 - 82 * B)],
        ...sh2(b.h, lerp(-90, -9, B), lerp(0, -5, B), lerp(-88, -9, A), lerp(2, -5, A)),
      });
    },
    p: mat,
  },
  hollow: {
    n: "Hollow hold",
    c: "Zona lombare incollata al tappetino. Se si stacca, piega le ginocchia.",
    a: "Tappetino",
    f: (t) => {
      const u = sin(t * 1.6),
        b = sup(14 + u);
      return S({
        ...b,
        c: -4,
        hd: pol([0, 0], 18, 200),
        a: [pol(b.s, 46, 193 + u), pol(b.s, 46, 197 + u)],
        ...sh2(b.h, -13 - u, -13 - u, -16 - u, -16 - u),
      });
    },
    p: mat,
  },
  plank: {
    n: "Plank",
    c: "Gomiti sotto le spalle, stringi glutei e addome, respira.",
    a: "Tappetino",
    f: (t) => {
      const b = line(32, 155, 138.5 + 0.7 * sin(t * 1.7)),
        x = b.s[0];
      return S({
        ...b,
        a: [
          [x + 23, 162],
          [x + 24, 162],
        ],
        e: [1, 1],
      });
    },
    p: mat,
  },
  sideplank: {
    n: "Plank laterale",
    c: "Gomito sotto la spalla, fianchi alti.",
    a: "Tappetino",
    f: (t) => {
      const b = line(32, 158, 138.5 + 0.7 * sin(t * 1.7)),
        x = b.s[0];
      return S({
        ...b,
        a: [
          [x + 23, 162],
          [x + 2, b.s[1] - 46],
        ],
        e: [1, 1],
      });
    },
    p: mat,
  },
  climber: {
    n: "Mountain climber",
    c: "Spalle sopra le mani, un ginocchio alla volta verso il petto.",
    a: "Tappetino",
    f: (t) => {
      const u = ease((1 + sin(t * 5)) / 2),
        b = line(36, 155, 117.5),
        g = (x: number): P => [36 + 56 * x, 155 - 7 * sin(PI * x)];
      return S({
        ...b,
        f: [g(u), g(1 - u)],
        a: [
          [130, 163],
          [133, 163],
        ],
      });
    },
    p: mat,
  },
  cobra: {
    n: "Addome, posizione del cobra",
    c: "Spingi con le mani e apri il petto. Il bacino resta a terra.",
    a: "Tappetino",
    f: (t) => {
      const u = (1 + sin(t * 0.9)) / 2,
        h = [86, 158],
        s = up(h, 57 - 7 * u);
      return S({
        h,
        s,
        c: 7,
        hd: [10, -16],
        a: [
          [132, 163],
          [135, 163],
        ],
        f: [
          [29.5, 161.5],
          [29.5, 161.5],
        ],
        pf: [1, 1],
      });
    },
    p: mat,
  },
  crunchel: {
    n: "Crunch con elastico",
    c: "Elastico in alto. Chiudi le costole verso il bacino.",
    a: "Elastici",
    f: (t) => {
      const u = cyc(t, 3, 0.36, 0.12, 0.42),
        l = 8 + 52 * u,
        h = [88, 133],
        s = up(h, l),
        m = pol(s, 19, -30 + l * 0.9);
      return S({
        h,
        s,
        c: 11 * u,
        a: [m, [m[0] + 2, m[1] + 1]],
        f: [
          [59.6, 161.5],
          [59.6, 161.5],
        ],
        pf: [1, 1],
      });
    },
    p: mat + '<circle cx="146" cy="12" r="5" fill="var(--fig-oggetto)"/>',
    x: (q) => el(146, 12, q.a[1]),
  },
  pallof: {
    n: "Pallof press",
    c: "Elastico di lato. Spingi le mani avanti senza ruotare il busto.",
    a: "Elastici",
    f: (t) => {
      const u = cyc(t, 3.4);
      return F({
        h: [100, 107],
        s: [100, 61],
        a: [
          [97, 80 + 5 * u],
          [103, 80 + 5 * u],
        ],
        f: [
          [84, 161],
          [116, 161],
        ],
        z: 5 + 5 * u,
      });
    },
    p: floor + '<path d="M14 40V169" stroke="var(--fig-oggetto)" stroke-width="5"/>',
    x: (q) =>
      el(14, 80, q.a[0]) +
      `<circle cx="100" cy="${q.a[0][1]}" r="${q.z!}" fill="var(--fig)" stroke="var(--fig-bordo)" stroke-width="2.5"/>`,
  },
  affondi: {
    n: "Affondi",
    c: "Passo lungo, ginocchio dietro verso terra.",
    a: "Niente",
    f: (t) => {
      const u = cyc(t, 3, 0.44, 0.08, 0.34),
        h = [97, 112 + 21 * u],
        s = up(h, 2);
      return S({
        h,
        s,
        a: [
          [s[0] - 2, s[1] + 46],
          [s[0] + 2, s[1] + 46],
        ],
        f: [
          [66 - 4 * u, 155 - 1 * u],
          [126, 161],
        ],
        to: [
          [72, 164],
          [136, 162.5],
        ],
      });
    },
    p: floor,
  },
  press: {
    n: "Shoulder press",
    c: "Spingi sopra la testa senza inarcare.",
    a: "Manubri",
    f: (t) => {
      const u = cyc(t, 3);
      return F({ a: [lp([70, 49], [82, 13], u), lp([130, 49], [118, 13], u)], e: [-1, 1] });
    },
    p: floor,
    x: (q) => db(...q.a[0]) + db(...q.a[1]),
  },
  petto: {
    n: "Petto al muro",
    c: "Avambraccio al muro, ruota il busto dall'altra parte.",
    a: "Niente",
    f: (t) => {
      const u = (1 + sin(t * 1.1)) / 2;
      return F({
        h: [103 - 3 * u, 105],
        s: [104 - 4 * u, 59],
        sw: 13 - 2 * u,
        hd: [-3 * u, -19],
        a: [
          [85, 104],
          [142, 38],
        ],
        e: [1, 1],
      });
    },
    p: '<path d="M149 14V169" stroke="var(--fig-oggetto)" stroke-width="5"/>' + floor,
  },
  bambino: {
    n: "Dorsali, posizione del bambino",
    c: "Bacino sui talloni, allunga le mani lontano.",
    a: "Tappetino",
    f: (t) => {
      const u = (1 + sin(t * 1.1)) / 2;
      return S({
        h: [48 - u, 143 + u],
        s: [93 - u, 151 + u],
        c: 7,
        hd: [18, 3],
        a: [
          [136, 163],
          [138, 163],
        ],
        f: [
          [40, 161.5],
          [40, 161.5],
        ],
        pf: [1, 1],
      });
    },
    p: mat,
  },
  spallecr: {
    n: "Spalle, braccio incrociato",
    c: "Porta il braccio verso il petto, spalla bassa.",
    a: "Niente",
    f: (t) => {
      const u = (1 + sin(t * 1.1)) / 2;
      return F({
        a: [
          [95 - 2 * u, 70],
          [70 - 2 * u, 67],
        ],
        e: [1, -1],
        ord: 1,
      });
    },
    p: floor,
  },
  flessori: {
    n: "Flessori dell'anca",
    c: "Ginocchio dietro a terra, spingi il bacino in avanti.",
    a: "Tappetino",
    f: (t) => {
      const u = (1 + sin(t * 0.9)) / 2,
        h = [84 + 8 * u, 134.6 + 1.2 * u],
        s = up(h, -3),
        K = [77, 161.5];
      return S({
        h,
        s,
        kn: [K, ik(h, [122, 161], LEG, -1)[0]],
        f: [
          [48.5, 161.5],
          [122, 161],
        ],
        pf: [1, 0],
        a: [
          [s[0] + 27, s[1] + 37],
          [s[0] + 29, s[1] + 36],
        ],
      });
    },
    p: mat,
  },
  quadri: {
    n: "Quadricipiti in piedi",
    c: "Tallone al gluteo, ginocchia vicine. Una mano al muro.",
    a: "Niente",
    f: (t) => {
      const u = sin(t * 1.1),
        h = [100, 104],
        s = [100, 58],
        K = pol(h, LEG, 88 + 2 * u),
        A = pol(K, LEG, 238 + 1.5 * u),
        T = [A[0] - 5, A[1] - 8];
      return S({
        h,
        s,
        f: [[100, 161], A],
        kn: [[100.5, 132.5], K],
        to: [[110, 162.5], T],
        a: [
          [145, 67],
          [T[0] + 1, T[1] + 1],
        ],
        e: [1, 1],
      });
    },
    p: '<path d="M152 20V169" stroke="var(--fig-oggetto)" stroke-width="5"/>' + floor,
  },
  femorali: {
    n: "Femorali",
    c: "Piegati dai fianchi, ginocchia morbide, testa rilassata.",
    a: "Niente",
    f: (t) => {
      const u = (1 + sin(t)) / 2,
        h = [90, 107],
        s = up(h, 104 + 9 * u);
      return S({
        h,
        s,
        c: 6,
        hd: [9, 16],
        a: [
          [s[0] - 3, Math.min(163, s[1] + 42)],
          [s[0] + 1, Math.min(163, s[1] + 42)],
        ],
      });
    },
    p: floor,
  },
  polpacci: {
    n: "Polpacci al muro",
    c: "Tallone dietro a terra, gamba tesa, spingi il bacino avanti.",
    a: "Niente",
    f: (t) => {
      const u = (1 + sin(t)) / 2,
        h = [100 + 3 * u, 114 + 1.5 * u],
        s = up(h, 20 + 2 * u);
      return S({
        h,
        s,
        a: [
          [155, 62],
          [155, 65],
        ],
        f: [
          [69.5, 161],
          [124, 161],
        ],
      });
    },
    p: wall,
  },
  pogo: {
    n: "Pogo jumps",
    c: "Saltelli piccoli, spingi solo con le caviglie.",
    a: "Niente",
    f: (t) => {
      const v = sin(t * 9),
        j = 11 * Math.max(0, v),
        g = Math.max(0, -v),
        y = 157 + 3 * g - j,
        h = [100, y - 56.5 + 1.5 * g],
        s = up(h, 3);
      return S({
        h,
        s,
        a: [
          [s[0] + 18, s[1] + 24 + 2 * v],
          [s[0] + 20, s[1] + 25 + 2 * v],
        ],
        f: [
          [99, y],
          [101, y],
        ],
        to: [
          [107, Math.min(163.5, y + 8)],
          [109, Math.min(163.5, y + 8)],
        ],
      });
    },
    p: floor,
  },
  twist: {
    n: "Body twist",
    c: "Saltelli sul posto: bacino e piedi girano da una parte, le braccia dall'altra.",
    a: "Niente",
    f: (t) => {
      const u = sin(t * 5),
        v = abs(u),
        j = 7 * Math.max(0, cos(t * 10)),
        h = [100, 108 - j + 2 * v],
        s = [100, 62 - j + 2 * v];
      return F({
        h,
        s,
        hw: 7 - 3 * v,
        sw: 13 - 3 * v,
        hd: [-2 * u, -19],
        a: [
          [75 - 13 * u, s[1] + 21 + 7 * u],
          [125 - 13 * u, s[1] + 21 - 7 * u],
        ],
        f: [
          [93 + 4 * u, 161 - j],
          [107 + 4 * u, 161 - j],
        ],
        to: [
          [93 + 4 * u + 9 * u - 3 * (1 - v), 163.5 - j],
          [107 + 4 * u + 9 * u + 3 * (1 - v), 163.5 - j],
        ],
      });
    },
    p: floor,
  },
  onda: {
    n: "Body waves",
    c: "Parti piegato in avanti, srotola la schiena e finisci in alto a braccia tese.",
    a: "Niente",
    f: (t) => {
      const u = cyc(t, 4.4, 0.42, 0.1, 0.38),
        h = [lerp(88, 102, u), lerp(108, 105, u)],
        s = up(h, lerp(112, -7, u)),
        g = (d: number): P => {
          const q = pol(s, 46, lerp(90, -98, u) + d);
          return [q[0], Math.min(163, q[1])];
        };
      return S({
        h,
        s,
        c: lerp(6, -3, u) + 5 * sin(PI * u),
        hd: u < 0.5 ? lp([10, 16], [18, -3], u * 2) : lp([18, -3], [-1, -19], u * 2 - 1),
        a: [g(-4), g(0)],
      });
    },
    p: floor,
  },
  elephant: {
    n: "Elephant walk",
    c: "Mani verso terra, stendi una gamba alla volta.",
    a: "Niente",
    f: (t) => {
      const A = (1 + sw(t, 3.6)) / 2,
        B = 1 - A,
        h = [88, 108],
        s = up(h, 110);
      return S({
        h,
        s,
        c: 5,
        hd: [9, 16],
        a: [
          [s[0] - 4, 163],
          [s[0], 163],
        ],
        f: [
          [97, 161 - 13 * A],
          [103, 161 - 13 * B],
        ],
        to: [
          [106, 163.5],
          [112, 163.5],
        ],
      });
    },
    p: floor,
  },
  squathold: {
    n: "Squat tenuto in basso",
    c: "Talloni a terra, gomiti che aprono le ginocchia.",
    a: "Niente",
    f: (t) => {
      const x = 2.5 * sin(t * 1.1),
        h = [78 + x, 142],
        s = up(h, 30 + x * 0.5);
      return S({
        h,
        s,
        a: [
          [s[0] + 24, s[1] + 10],
          [s[0] + 26, s[1] + 11],
        ],
      });
    },
    p: floor,
  },
  cosacco: {
    n: "Squat cosacchi",
    c: "Scendi su una gamba, l'altra resta tesa. Alterna.",
    a: "Niente",
    f: (t) => {
      const v = sw(t, 6),
        x = 100 - 22 * v,
        dx = 27 + 22 * abs(v),
        y = 161 - Math.sqrt(56.4 ** 2 - dx * dx),
        s = [x + 2 * v, y - 44];
      return F({
        h: [x, y],
        s,
        a: [
          [s[0] - 4, s[1] + 25],
          [s[0] + 4, s[1] + 25],
        ],
        f: [
          [66, 161],
          [134, 161],
        ],
      });
    },
    p: floor,
  },
  toracica: {
    n: "Rotazioni toraciche in squat",
    c: "Resta in squat, una mano a terra e l'altra verso il cielo. Alterna.",
    a: "Niente",
    f: (t) => {
      const v = sw(t, 6),
        A = Math.max(0, -v),
        B = Math.max(0, v),
        s = [100 - 5 * v, 99];
      return F({
        h: [100, 141],
        s,
        hd: [7 * v, -18],
        lf: 1,
        sw: 13 - 2 * abs(v),
        f: [
          [70, 161],
          [130, 161],
        ],
        a: [pol([s[0] - 13 + 2 * abs(v), 99], 46, lerp(78, 258, A)), pol([s[0] + 13 - 2 * abs(v), 99], 46, lerp(102, -78, B))],
        e: [1, -1],
      });
    },
    p: mat,
  },
  ago: {
    n: "Needle thread",
    c: "Infila il braccio sotto il petto, poi aprilo verso il soffitto.",
    a: "Tappetino",
    f: (t) => {
      const u = cyc(t, 5, 0.42, 0.1, 0.38),
        s = [lerp(118, 115, u), lerp(134, 117, u)],
        z = 0.3,
        dn2 = [s[0] - 18, Math.min(162, s[1] + 46)];
      let w: P,
        l = ARM;
      if (u < z) w = lp([86, 161], dn2, u / z);
      else {
        const q = turn(s, 180 - (180 * (u - z)) / (1 - z), -3);
        w = [q.p[0], Math.min(162, q.p[1])];
        l = Math.max(9, Math.hypot(w[0] - s[0], w[1] - s[1]) / 2 + 0.6);
      }
      return quad({ s, c: 3 * (1 - u), a: [[116, 163], w], al: [ARM, l], hd: lp([13, 13], [15, -12], u) });
    },
    p: mat,
  },
  wgs: {
    n: "World's greatest stretch",
    c: "Affondo lungo, gomito verso terra, poi apri il braccio in alto.",
    a: "Tappetino",
    f: (t) => {
      const u = cyc(t, 5, 0.42, 0.12, 0.36),
        h = [88, 137],
        s = up(h, lerp(80, 66, u)),
        z = 0.3,
        d0 = [s[0] + 12, Math.min(162, s[1] + 46)];
      let w: P,
        l = ARM;
      if (u < z) w = lp([112, 159], d0, u / z);
      else {
        const q = turn(s, 180 - (180 * (u - z)) / (1 - z), 2);
        w = [q.p[0], Math.min(162, q.p[1])];
        l = Math.max(9, Math.hypot(w[0] - s[0], w[1] - s[1]) / 2 + 0.6);
      }
      return S({
        h,
        s,
        a: [[131, 163], w],
        al: [ARM, l],
        hd: lp([18, 5], [15, -12], u),
        kn: [[73.4, 161.5], ik(h, [122, 161], LEG, -1)[0]],
        f: [
          [45, 161.5],
          [122, 161],
        ],
        pf: [1, 0],
      });
    },
    p: mat,
  },
  novanta: {
    n: "Passaggi 90/90",
    c: "Seduto, mani dietro. Porta le ginocchia da un lato all'altro.",
    a: "Tappetino",
    f: (t) => {
      const u = sw(t, 6),
        v = abs(u),
        m = (a: P, b: P, c: P) => (u < 0 ? lp(b, a, v) : lp(b, c, v));
      return F({
        h: [100, 151],
        s: [100 + 2 * u, 105],
        a: [
          [71, 149],
          [129, 149],
        ],
        bk: [1, 1],
        lf: 1,
        f: [
          [68, 162],
          [132, 162],
        ],
        kn: [m([52, 158], [74, 130], [92, 154]), m([108, 154], [126, 130], [148, 158])],
      });
    },
    p: mat,
  },
  novantafold: {
    n: "90/90 in avanti",
    c: "Schiena lunga, petto verso la gamba davanti.",
    a: "Tappetino",
    f: (t) => {
      const u = cyc(t, 6, 0.36, 0.24, 0.3),
        s = lp([99, 105], [82, 122], u);
      return F({
        h: [102, 151],
        s,
        hd: lp([0, -19], [-9, -15], u),
        lf: 1,
        a: [lp([64, 146], [50, 162], u), lp([112, 146], [88, 163], u)],
        kn: [
          [62, 157],
          [133, 151],
        ],
        f: [
          [92, 163],
          [152, 162],
        ],
      });
    },
    p: mat,
  },
  pancake: {
    n: "Pancake in piedi",
    c: "Gambe larghe e tese, piegati dai fianchi e lascia scendere il busto.",
    a: "Niente",
    f: (t) => {
      const u = (1 + sin(t * 1.1)) / 2,
        h = [90, 111],
        s = up(h, 114 + 8 * u);
      return S({
        h,
        s,
        c: 6,
        hd: [7, 17],
        f: [
          [62, 161],
          [106, 161],
        ],
        k: [1, -1],
        a: [
          [s[0] - 9, s[1] + 22],
          [s[0] - 5, s[1] + 24],
        ],
      });
    },
    p: floor,
  },
  /* ---------- meditazione ---------- */
  mposa: {
    n: "Siediti e lascia andare",
    c: "Comodo, schiena dritta ma morbida.",
    a: "Niente",
    f: (t) => sit(t, 0),
    x: (q) => halo(q),
    p: "",
  },
  mrespiro: {
    n: "Respiro guidato",
    c: "Quattro secondi dentro, sei fuori.",
    a: "Niente",
    v: (t) => {
      const x = t % 10,
        i = x < 4,
        u = i ? ease(x / 4) : 1 - ease((x - 4) / 6),
        r = 34 + 42 * u;
      return `<circle cx="100" cy="88" r="${r1(r + 8)}" fill="var(--fig)" opacity=".14"/><circle cx="100" cy="88" r="${r1(r)}" fill="var(--fig)" opacity=".3"/><circle cx="100" cy="88" r="76" stroke="var(--app-hairline)" stroke-width="2"/><text x="100" y="86" text-anchor="middle" font-size="15" font-weight="600" fill="var(--foreground)">${i ? "Inspira" : "Espira"}</text><text x="100" y="107" text-anchor="middle" font-size="20" fill="var(--foreground)">${Math.floor(i ? x : x - 4) + 1}</text>`;
    },
  },
  mosserva: { n: "Segui il respiro", c: "Quando la mente scappa, torna qui.", a: "Niente", f: (t) => sit(t, 0), x: (q) => halo(q), p: "" },
  mrientro: {
    n: "Torna piano",
    c: "Muovi dita e spalle, poi apri gli occhi.",
    a: "Niente",
    f: (t) => sit(t, (1 + sin(t * 0.7 - 1.5)) / 2),
    x: (q) => halo(q),
    p: "",
  },
  /* ---------- viso ---------- */
  vapri: {
    n: "Apri e chiudi la bocca",
    c: "Lento e senza scatti. Denti che non si toccano mai.",
    a: "Viso",
    v: (t) => face({ o: cyc(t, 4, 0.4, 0.1, 0.4) }),
  },
  vlingua: {
    n: "Lingua al palato",
    c: "Punta della lingua dietro i denti di sopra, apri solo a metà.",
    a: "Viso",
    v: (t) => {
      const u = cyc(t, 4, 0.36, 0.2, 0.34);
      return prof({ j: 12 * u, hi: "sotto", g: u, tg: 1 });
    },
  },
  vmento: {
    n: "Mento indietro",
    c: "Spingi il mento indietro, come per fare il doppio mento. Tieni 3 secondi.",
    a: "Viso",
    v: (t) => {
      const u = cyc(t, 6, 0.2, 0.5, 0.2);
      return prof({ x: -9 * u, hi: "nuca", g: u, ar: [158, 92, -16 * u] });
    },
  },
  vpugno: {
    n: "Apertura con resistenza",
    c: "Pugno sotto il mento, prova ad aprire contro la mano. Forza leggera, 5 secondi.",
    a: "Viso",
    v: (t) => {
      const u = cyc(t, 7, 0.15, 0.6, 0.15);
      return prof({ j: 4 * u, hi: "sotto", g: u, fist: 1 });
    },
  },
  vmass: {
    n: "Masseteri, stringi e molla",
    c: "Dita sulle guance, stringi i denti al 30%, tieni 3 secondi e molla del tutto.",
    a: "Viso",
    v: (t) => {
      const u = cyc(t, 6, 0.14, 0.45, 0.14);
      return face({ hi: "mass", g: u, hand: 1, o: 0.16 * (1 - u) });
    },
  },
  vbacio: {
    n: "Bacio al soffitto",
    c: "Testa indietro con calma, labbra in fuori verso l'alto. Senti tirare sotto il mento.",
    a: "Viso",
    v: (t) => {
      const u = cyc(t, 6, 0.24, 0.4, 0.24);
      return prof({ r: -30 * u, k: u, hi: "collo", g: u });
    },
  },
  vplat: {
    n: "Platisma",
    c: "Tira gli angoli della bocca in basso e di lato, finché il collo si tende.",
    a: "Viso",
    v: (t) => {
      const u = cyc(t, 4.5, 0.2, 0.4, 0.2);
      return face({ m: -1 * u, w: 5 * u, hi: "plat", g: u, o: 0.1 * u });
    },
  },
  vguance: {
    n: "Guance, sorriso largo",
    c: "Labbra chiuse, sorridi più largo che puoi e tieni 3 secondi.",
    a: "Viso",
    v: (t) => {
      const u = cyc(t, 4.5, 0.2, 0.4, 0.2);
      return face({ m: 1.1 * u, w: 8 * u, hi: "guance", g: u });
    },
  },
  vcollo: {
    n: "Collo da sdraiato",
    c: "Mento verso il petto, stacca la testa di pochi centimetri. Spalle a terra.",
    a: "Viso",
    f: (t) => {
      const u = cyc(t, 4, 0.25, 0.35, 0.3),
        b = sup();
      return S({
        ...b,
        hd: pol([0, 0], 19, 186 + 30 * u),
        a: [
          [112, 163],
          [113, 163],
        ],
        f: [
          [149, 161],
          [152, 161],
        ],
      });
    },
    p: mat,
  },
  vmassag: {
    n: "Massaggio della mandibola",
    c: "Cerchi lenti con due dita davanti alle orecchie, bocca molle.",
    a: "Viso",
    v: (t) => face({ o: 0.22, hi: "mass", g: 0.5, hand: 1, cr: t * 3 }),
  },
};
/* ---------- volto: fronte e profilo ---------- */
const hiE = (x: number, y: number, a: number, b: number, g: number, r = 0) =>
  `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" transform="rotate(${r} ${x} ${y})" fill="var(--fig-muscolo)" opacity="${(0.12 + 0.78 * g).toFixed(2)}"/>`;
function face(q: Volto) {
  const o = q.o || 0,
    j = 15 * o,
    g = q.g || 0,
    m = q.m || 0,
    w = 13 + (q.w || 0),
    y = 101 + j * 0.25,
    Y = 132 + j,
    L = 'stroke="var(--fig-volto)" stroke-width="3.2"';
  const H = (z: number) => {
    const cx = 100 + z * 36 + (q.cr !== undefined ? 3.5 * cos(q.cr) * z : 0),
      cy = 96 + (q.cr !== undefined ? 3.5 * sin(q.cr) : 0);
    return `<path d="M${100 + z * 66} 176Q${100 + z * 64} 138 ${cx + z * 9} ${cy + 9}" stroke="var(--fig-bordo)" stroke-width="18"/><path d="M${100 + z * 66} 176Q${100 + z * 64} 138 ${cx + z * 9} ${cy + 9}" stroke="var(--fig-2)" stroke-width="13"/><path d="M${cx + z * 8} ${cy + 8}L${cx} ${cy - 3}M${cx + z * 10} ${cy + 4}L${cx + z * 4} ${cy - 8}" stroke="var(--fig-2)" stroke-width="6.5"/>`;
  };
  return `<path d="M80 112V142Q78 154 44 160L36 178H164L156 160Q122 154 120 142V112Z" fill="var(--fig-2)"/>${q.hi === "plat" ? [-1, 1].map((z) => [9, 17].map((d) => `<path d="M${100 + z * d} 138L${100 + z * (d + 7)} 166" stroke="var(--fig-muscolo)" stroke-width="4" opacity="${0.1 + 0.85 * g}"/>`).join("")).join("") : ""}
 <ellipse cx="57" cy="74" rx="6" ry="11" fill="var(--fig-2)"/><ellipse cx="143" cy="74" rx="6" ry="11" fill="var(--fig-2)"/>
 <path d="M58 58C58 14 142 14 142 58L141 88Q140 ${106 + j * 0.6} 131 ${113 + j * 0.8}L115 ${Y - 3}Q100 ${Y + 5} 85 ${Y - 3}L69 ${113 + j * 0.8}Q60 ${106 + j * 0.6} 59 88Z" fill="var(--fig)"/>
 <path d="M57 60C50 8 150 8 143 60Q138 42 124 37Q98 43 76 37Q62 42 57 60Z" fill="var(--fig-capelli)"/>
 ${q.hi === "mass" ? hiE(68, 98, 6.5, 14, g, -12) + hiE(132, 98, 6.5, 14, g, 12) : ""}${q.hi === "guance" ? hiE(75, 88, 8, 7, g) + hiE(125, 88, 8, 7, g) : ""}
 <path d="M73 58Q81 54 89 58M111 58Q119 54 127 58" ${L}/><circle cx="81" cy="68" r="3.6" fill="var(--fig-volto)"/><circle cx="119" cy="68" r="3.6" fill="var(--fig-volto)"/><path d="M100 68L96 86H103" ${L} stroke-width="2.6"/>
 ${o > 0.12 ? `<path d="M${100 - w} ${y - m * 3}Q100 ${y - 5} ${100 + w} ${y - m * 3}Q100 ${y + 5 + j * 1.5} ${100 - w} ${y - m * 3}Z" fill="var(--fig-volto)" ${L}/>` : `<path d="M${100 - w} ${y - m * 4}Q100 ${y + m * 7} ${100 + w} ${y - m * 4}" ${L}/>`}${q.hand ? H(-1) + H(1) : ""}`;
}
function prof(q: Volto) {
  const g = q.g || 0,
    j = q.j || 0,
    k = q.k || 0,
    r = q.r || 0,
    x = q.x || 0,
    L = 'stroke="var(--fig-volto)" stroke-width="3.2"';
  return `<path d="M66 ${100}C64 140 60 150 34 160L28 178H142L132 162C112 156 108 144 ${110 + x * 0.4} ${112 + r * 0.2}Z" fill="var(--fig-2)"/>${q.hi === "nuca" ? hiE(70 + x * 0.5, 128, 6, 20, g, 6) : ""}${q.hi === "collo" ? `<path d="M${113 + r * 0.15} ${122 + r * 0.25}Q108 142 118 156" stroke="var(--fig-muscolo)" stroke-width="7" opacity="${0.1 + 0.85 * g}"/>` : ""}
 <g transform="translate(${x} 0) rotate(${r} 84 112)"><g transform="rotate(${j} 86 82)"><path d="M80 74L84 106Q86 113 94 116L122 126Q134 128 136 117L135 108L138 103L135 97L104 84Z" fill="var(--fig)"/>${q.hi === "sotto" ? `<path d="M94 117L121 127" stroke="var(--fig-muscolo)" stroke-width="7" opacity="${0.1 + 0.85 * g}"/>` : ""}</g>
 <path d="M58 72C50 20 96 8 118 16C134 22 138 38 137 54L148 76Q148 80 139 81L139 88L${140 + 6 * k} 94L${136 + 2 * k} 98L104 97Q88 104 74 98Q62 92 58 72Z" fill="var(--fig)"/>${k ? `<path d="M136 92L${140 + 7 * k} 95L${136 + 3 * k} 103Z" fill="var(--fig)" stroke="var(--fig)" stroke-width="4"/>` : ""}
 ${q.tg ? `<path d="M110 92Q123 83 134 89" stroke="var(--fig-muscolo)" stroke-width="4.5"/>` : ""}<path d="M56 78C44 18 98 2 122 15Q134 22 136 40Q118 30 100 40Q94 56 84 58Q80 84 70 96Q58 90 56 78Z" fill="var(--fig-capelli)"/><path d="M84 66Q94 62 94 72Q92 82 85 82" ${L}/><path d="M118 54Q126 50 132 54" ${L}/><circle cx="126" cy="62" r="3.4" fill="var(--fig-volto)"/>${j || k || q.tg ? "" : `<path d="M127 99L137 98" ${L} stroke-width="2.6"/>`}</g>
 ${q.fist ? `<path d="M150 178L132 146" stroke="var(--fig-bordo)" stroke-width="22"/><path d="M150 178L132 146" stroke="var(--fig-2)" stroke-width="15"/><rect x="112" y="${128 + j * 0.3}" width="28" height="20" rx="9" fill="var(--fig-2)" stroke="var(--fig-bordo)" stroke-width="2.5"/>` : ""}
 ${q.ar ? `<path d="M${q.ar[0] + 8 + q.ar[2]} 120h-22m7-7l-7 7l7 7" stroke="var(--fig-muscolo)" stroke-width="4" opacity="${0.25 + 0.7 * g}"/>` : ""}`;
}
/* ---------- disegno ---------- */
const r1 = (v: number) => v.toFixed(1),
  pt = (p: P) => r1(p[0]) + " " + r1(p[1]);
export function risolvi(q: Posa) {
  return [0, 1].map((i) => {
    const z = i ? 1 : -1,
      A0 = [q.s[0] + z * q.sw, q.s[1]],
      H0 = [q.h[0] + z * q.hw, q.h[1]],
      l = q.al ? q.al[i] : ARM;
    const A = ik(A0, q.a[i], l, q.e[i]),
      B = q.kn ? [q.kn[i], q.f[i]] : ik(H0, q.f[i], LEG, q.k[i]);
    return { S: A0, E: A[0], W: A[1], H: H0, K: B[0], N: B[1] };
  });
}
export function disegna(k: string, t: number): string {
  const E = MOVIMENTI[k];
  if (!E) return "";
  if (E.v) return E.v(t);
  const q = E.f!(t),
    { h, s } = q,
    J = risolvi(q);
  let hd = q.hd;
  if (!hd) {
    const d = Math.hypot(s[0] - h[0], s[1] - h[1]) || 1;
    hd = [((s[0] - h[0]) / d) * 19, ((s[1] - h[1]) / d) * 19];
  }
  const st = (d: string, c: string, w: number) =>
      `<path d="${d}" stroke="var(--fig-bordo)" stroke-width="${w + 4}"/><path d="${d}" stroke="${c}" stroke-width="${w}"/>`,
    col = (i: number) => (q.fr || i ? "var(--fig)" : "var(--fig-2)");
  const L = (i: number) => {
    const j = J[i],
      dx = j.N[0] - j.K[0],
      dy = j.N[1] - j.K[1],
      d = Math.hypot(dx, dy) || 1;
    let T: P;
    if (q.to) T = q.to[i];
    else if (q.fr) T = [j.N[0] + (i ? 4 : -4), j.N[1] + 2.5];
    else if (q.pf?.[i]) T = [j.N[0] + (dx / d) * 8, j.N[1] + (dy / d) * 8];
    else T = [j.N[0] + (dy / d) * 10, j.N[1] - (dx / d) * 10 + (abs(dy) / d > 0.7 ? 1.5 : 0)];
    return st(`M${pt(j.H)}L${pt(j.K)}L${pt(j.N)}`, col(i), 10) + `<path d="M${pt(j.N)}L${pt(T)}" stroke="${col(i)}" stroke-width="7.5"/>`;
  };
  const A = (i: number) =>
    st(`M${pt(J[i].S)}L${pt(J[i].E)}L${pt(J[i].W)}`, col(i), 8) +
    `<circle cx="${r1(J[i].W[0])}" cy="${r1(J[i].W[1])}" r="5" fill="${col(i)}"/>`;
  const n = [-(s[1] - h[1]), s[0] - h[0]],
    d = Math.hypot(...n) || 1,
    z = q.c * -1.6,
    cx = (s[0] + h[0]) / 2 + (n[0] / d) * z,
    cy = (s[1] + h[1]) / 2 + (n[1] / d) * z,
    hx = [s[0] + hd[0], s[1] + hd[1]];
  const neck = `<path d="M${pt(s)}L${pt(hx)}" stroke="var(--fig)" stroke-width="8"/>`;
  const torso = q.fr
    ? `<path d="M${r1(s[0] - q.sw)} ${r1(s[1])}H${r1(s[0] + q.sw)}L${r1(h[0] + q.hw)} ${r1(h[1])}H${r1(h[0] - q.hw)}Z" fill="var(--fig)" stroke="var(--fig)" stroke-width="9"/>`
    : st(`M${pt(h)}Q${r1(cx)} ${r1(cy)} ${pt(s)}`, "var(--fig)", 15);
  const head = neck + `<circle cx="${r1(hx[0])}" cy="${r1(hx[1])}" r="10.5" fill="var(--fig)"/>`,
    x = E.x ? E.x(q) : "",
    bk = q.bk || [0, 0];
  const sf = E.p ?? "";
  if (q.fr)
    return (
      sf +
      (q.back ? x : "") +
      (bk[0] ? A(0) : "") +
      (bk[1] ? A(1) : "") +
      (q.lf ? "" : L(0) + L(1)) +
      torso +
      head +
      (q.lf ? L(0) + L(1) : "") +
      (q.ord ? (bk[1] ? "" : A(1)) + (bk[0] ? "" : A(0)) : (bk[0] ? "" : A(0)) + (bk[1] ? "" : A(1))) +
      (q.back ? "" : x)
    );
  return sf + A(0) + L(0) + torso + (q.ht ? "" : head) + L(1) + x + A(1) + (q.ht ? head : "");
}
