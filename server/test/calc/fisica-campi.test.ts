/**
 * Magnetismo, induzione e onde: i risultati ritrovati per un'altra strada a partire dalla traccia scritta (somme di
 * tratti, prodotti vettoriali, derivate numeriche), versi compresi.
 */
import { describe, expect, test } from 'vitest';
import { checkPart, type CalcInstance } from '@so/shared';
import { FISICA } from '../../src/calc/fisica/index.ts';
import { data, evaluate } from './tex.ts';

const MU0 = 4e-7 * Math.PI;
const C = 3e8;
type Vector = readonly [number, number, number];
const cross = (a: Vector, b: Vector): Vector => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const times = (k: number, a: Vector): Vector => [k * a[0], k * a[1], k * a[2]];
const plus = (a: Vector, b: Vector): Vector => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

const exercise = (id: string) => FISICA.find((e) => e.id === id)!;
const value = (i: CalcInstance, part: string): number => i.parts.find((p) => p.id === part)!.value;
const each = (id: string, check: (i: CalcInstance, d: number[], where: string) => void): void => {
  for (let seed = 0; seed <= 60; seed++) {
    const i = exercise(id).instance(seed);
    check(i, data(i), `${id}, seme ${seed}`);
  }
};
const near = (actual: number, expected: number, where: string): void =>
  expect(Math.abs(actual - expected), `${where}: ${actual} e ${expected}`).toBeLessThanOrEqual(2e-3 * Math.abs(expected));
const slope = (f: (t: number) => number, t: number, h: number): number => (f(t + h) - f(t - h)) / (2 * h);

test('i conti dei passaggi si leggono: π, radici, seno e coseno, esponenziali', () => {
  expect(evaluate(String.raw`\frac{4\pi\times 10^{-7}\cdot 2{,}00}{2\pi\cdot 0{,}250}`)).toBeCloseTo(1.6e-6, 12);
  expect(evaluate(String.raw`0{,}100\cdot\sqrt{\frac{0{,}0200}{5{,}00\times 10^{-7}}}`)).toBeCloseTo(20, 9);
  expect(evaluate(String.raw`-2{,}00\cdot\cos(3{,}14)`)).toBeCloseTo(2, 4);
  expect(evaluate(String.raw`3{,}00\cdot(1 - e^{-1{,}0})`)).toBeCloseTo(1.8964, 4);
  expect(evaluate(String.raw`\frac{e}{2}`)).toBeNull();
  expect(evaluate(String.raw`4\pi r`)).toBeNull();
});

/** Legge elementare di Laplace sommata sui tratti di una spira: il campo lungo l'asse. */
function ringField(current: number, radius: number, x: number): number {
  const n = 2000;
  let total = 0;
  for (let k = 0; k < n; k++) {
    const a = 2 * Math.PI * (k + 0.5) / n;
    const dl = times(2 * Math.PI * radius / n, [-Math.sin(a), Math.cos(a), 0]);
    const r: Vector = [-radius * Math.cos(a), -radius * Math.sin(a), x];
    total += MU0 / (4 * Math.PI) * current * cross(dl, r)[2] / Math.hypot(...r) ** 3;
  }
  return total;
}

/** Campo di un filo parallelo a x, con corrente `i` verso destra e passante per y = `at`, nel punto y. */
const wireField = (i: number, at: number, y: number): Vector => {
  const rho: Vector = [0, y - at, 0];
  return times(MU0 * i / (2 * Math.PI * (y - at) ** 2), cross([1, 0, 0], rho));
};
const words = (i: CalcInstance, pattern: RegExp): string[] => [...i.text.matchAll(pattern)].map((m) => m[1]!);

describe('sorgenti', () => {
  test('orbita e anello: somma dei tratti della spira', () => {
    each('campo-elettrone-in-orbita', (i, [r, v], w) => near(value(i, 'B'), ringField(1.6e-19 * v! / (2 * Math.PI * r!), r!, 0), w));
    each('anello-carico-rotante', (i, [cm, uc, omega, x], w) =>
      near(value(i, 'B') * 1e-12, ringField(uc! * 1e-6 * omega! / (2 * Math.PI), cm! * 1e-2, x! * 1e-2), w));
  });

  test('due fili: campo nullo nel punto trovato, forza e campo elettrico dai prodotti vettoriali', () => {
    each('campo-nullo-due-fili', (i, [a, d, b, q, at, speed], w) => {
      const [s1, s2, sv] = words(i, /verso (destra|sinistra)(?=[;.])/g).map((x) => (x === 'destra' ? 1 : -1)) as [number, number, number];
      const field = (y: number) => plus(wireField(s1 * a!, 0, y), wireField(s2 * b!, d! * 1e-2, y));
      const zero = value(i, 'y') * 1e-2;
      expect(Math.abs(field(zero)[2]), w).toBeLessThan(1e-9 * Math.abs(wireField(a!, 0, zero)[2]));
      const v: Vector = [sv * speed! * 1e6, 0, 0];
      const vb = cross(v, field(at! * 1e-2));
      near(value(i, 'F'), q! * 1e-6 * vb[1], w);
      near(value(i, 'E'), -vb[1], w);
    });
  });

  test('forza fra i fili: dal campo del primo sul secondo', () => {
    each('forza-tra-fili', (i, [cm, density, i1], w) => {
      const d = cm! * 1e-2;
      // la forza sul secondo filo, sopra il primo: verso il basso è attrattiva
      const attraction = (i2: number) => -cross([i2, 0, 0], wireField(i1!, 0, d))[1];
      const i2 = value(i, 'I2');
      near(attraction(i2), i.text.includes('si attraggono') ? density! : -density!, w);
      near(value(i, 'F'), attraction(-i2 * (i.text.includes('triplicata') ? 3 : 2)), w);
    });
  });
});

describe('induzione', () => {
  // verso positivo antiorario per chi guarda: normale verso chi guarda
  test('spira e inversione: il segno è meno la variazione del flusso', () => {
    each('spira-campo-variabile', (i, [cm, rate], w) => {
      const normal = i.text.includes('**uscente**') ? 1 : -1;
      const growth = i.text.includes('aumenta') ? 1 : -1;
      near(value(i, 'fem') * 1e-3, -normal * growth * rate! * Math.PI * (cm! * 1e-2) ** 2, w);
    });
    each('inversione-del-campo', (i, [cm2, r, b, dt], w) => {
      const turns = Number(/di (\d+) spire/.exec(i.text)![1]);
      const start = /diretto verso (l'alto|il basso), si inverte/.exec(i.text)![1] === 'l\'alto' ? b! : -b!;
      near(value(i, 'I'), -turns * cm2! * 1e-4 * (-start - start) / dt! / r!, w);
    });
  });

  test('bobina nel solenoide: derivata numerica del flusso', () => {
    each('bobina-nel-solenoide', (i, [cm, t], w) => {
      const n = evaluate(/ha \$(.+?)\$ spire al metro/.exec(i.text)![1]!)!;
      const turns = Number(/ha raggio .+ e (\d+) spire/.exec(i.text)![1]);
      const [, i0, rest] = /I\(t\) = ([\d{},]+)\\,(.+?)\s*\$\$/.exec(i.text)!;
      const alpha = evaluate(/e\^\{-([\d{},]+?)\\,t\}/.exec(rest!)![1]!)!;
      const current = (x: number) => evaluate(i0!)! * (rest!.includes('1 -') ? 1 - Math.exp(-alpha * x) : Math.exp(-alpha * x));
      const flux = (x: number) => turns * MU0 * n * current(x) * Math.PI * (cm! * 1e-2) ** 2;
      near(value(i, 'fem0') * 1e-3, -slope(flux, 0, 1e-5), w);
      near(value(i, 'fem1') * 1e-3, -slope(flux, t!, 1e-5), w);
    });
  });

  test('ali: il potenziale è più alto dove v × B spinge le cariche positive', () => {
    const compass: Record<string, Vector> = { nord: [0, 1, 0], sud: [0, -1, 0], est: [1, 0, 0], ovest: [-1, 0, 0] };
    each('fem-ali-aereo', (i, [span, v, b], w) => {
      const [first, then] = words(i, /verso \*\*(\w+)\*\*/g) as [string, string];
      const field: Vector = [0, 0, (i.text.includes('diretta verso il basso') ? -1 : 1) * b! * 1e-6];
      const push = (h: string) => times(span! * v!, cross(compass[h]!, field));
      near(value(i, 'prima') * 1e-3, -push(first)[0], w);
      near(value(i, 'dopo') * 1e-3, push(then)[1], w);
    });
  });

  test('disco: somma delle fem dei tratti del raggio', () => {
    each('generatore-omopolare', (i, [r, b, emf], w) => {
      const n = 1000;
      let total = 0;
      for (let k = 0; k < n; k++) total += b! * value(i, 'omega') * (k + 0.5) / n * r! * r! / n;
      near(total, emf!, w);
      near(value(i, 'giri') / 60 * 2 * Math.PI, value(i, 'omega'), w);
    });
  });

  test('alternatore: massimi su un giro, con la derivata numerica del flusso', () => {
    each('alternatore-spira-quadrata', (i, [cm, f, b, r], w) => {
      const flux = (t: number) => b! * (cm! * 1e-2) ** 2 * Math.cos(2 * Math.PI * f! * t);
      const ts = Array.from({ length: 1000 }, (_, k) => k / 1000 / f!);
      const emf = ts.map((t) => -slope(flux, t, 1e-7));
      const max = (xs: number[]) => Math.max(...xs);
      near(value(i, 'flusso') * 1e-3, max(ts.map(flux)), w);
      near(value(i, 'fem'), max(emf), w);
      near(value(i, 'I'), max(emf) / r!, w);
      near(value(i, 'P'), max(emf.map((e) => e * e / r!)), w);
      near(value(i, 'tau') * 2 * Math.PI * f!, value(i, 'P'), w);
    });
  });
});

/** Le grandezze che oscillano: la funzione del tempo di cui si chiede la derivata, letta dalla traccia. */
const OSCILLATING: Record<string, (i: CalcInstance, d: number[]) => { flux: (t: number) => number; sign: 1 | -1; t: number; f: number; unit: number }> = {
  'pickup-chitarra': (i, [mm, f, ms]) => {
    const turns = Number(/con (\d+) spire/.exec(i.text)![1]);
    const [, b0, b1] = /B\(t\) = ([\d{},]+) \+ ([\d{},]+)/.exec(i.text)!;
    const area = Math.PI * (mm! * 1e-3) ** 2;
    return { flux: (t) => turns * area * 1e-3 * (evaluate(b0!)! + evaluate(b1!)! * Math.sin(2 * Math.PI * f! * t)), sign: -1, t: ms! * 1e-3, f: f!, unit: 1e-3 };
  },
  'fem-autoindotta': (_, [mh, imax, f, ms]) => ({ flux: (t) => mh! * 1e-3 * imax! * Math.sin(2 * Math.PI * f! * t), sign: -1, t: ms! * 1e-3, f: f!, unit: 1 }),
  'corrente-di-spostamento': (_, [uf, vmax, khz, us]) => ({ flux: (t) => uf! * 1e-6 * vmax! * Math.sin(2 * Math.PI * khz! * 1e3 * t), sign: 1, t: us! * 1e-6, f: khz! * 1e3, unit: 1 }),
};

describe.each(Object.keys(OSCILLATING))('%s', (id) => {
  test('ampiezza e valore all\'istante dato: derivata numerica', () => {
    each(id, (i, d, w) => {
      const { flux, sign, t, f, unit } = OSCILLATING[id]!(i, d);
      const h = 1e-4 / f;
      const max = Math.max(...Array.from({ length: 1000 }, (_, k) => Math.abs(slope(flux, k / 1000 / f, h))));
      near(value(i, 'max') * unit, max, w);
      near(value(i, 'ora') * unit, sign * slope(flux, t, h), w);
      // né quasi nullo né quasi uguale all'ampiezza
      const ratio = Math.abs(value(i, 'ora')) / value(i, 'max');
      expect(ratio, w).toBeGreaterThan(0.5);
      expect(ratio, w).toBeLessThan(0.95);
    });
  });

  test('chi lascia la calcolatrice in gradi lo legge nel messaggio', () => {
    each(id, (i, d, w) => {
      const { sign, t, f } = OSCILLATING[id]!(i, d);
      const p = i.parts.find((x) => x.id === 'ora')!;
      const answer = sign * value(i, 'max') * Math.cos(2 * Math.PI * f * t * Math.PI / 180);
      expect(checkPart(p, `${answer.toExponential(3)} ${p.unit}`).message, w).toMatch(/in gradi/);
    });
  });
});

test('laser: media nel tempo del vettore di Poynting', () => {
  each('laser-industriale', (i, [mm, mv], w) => {
    const n = 1000;
    let mean = 0;
    for (let k = 0; k < n; k++) {
      const s = Math.sin(2 * Math.PI * k / n);
      mean += mv! * 1e6 * s * value(i, 'B') * 1e-3 * s / MU0 / n;
    }
    near(value(i, 'I') * 1e6, mean, w);
    near(value(i, 'P'), mean * Math.PI * (mm! / 2000) ** 2, w);
  });
});

test('pressione: quantità di moto ceduta dai fotoni in un secondo, doppia se rimbalzano', () => {
  each('pressione-di-radiazione', (i, [mw, mm], w) => {
    const incoming = mw! * 1e-3 / C;
    const outgoing = i.text.includes('riflette') ? -incoming : 0;
    near(value(i, 'p') * 1e-6 * Math.PI * (mm! / 2000) ** 2, incoming - outgoing, w);
  });
});

test('circuito LC: la stessa energia nell\'induttore e nel condensatore', () => {
  each('circuito-lc', (i, [l, uf, current], w) => near(uf! * 1e-6 * value(i, 'V') ** 2 / 2, l! * current! ** 2 / 2, w));
});

test('dove si chiede un segno, escono tutti e due', () => {
  const signed: Record<string, string[]> = {
    'campo-nullo-due-fili': ['y', 'F', 'E'], 'forza-tra-fili': ['I2', 'F'], 'spira-campo-variabile': ['fem'],
    'bobina-nel-solenoide': ['fem0', 'fem1'], 'fem-ali-aereo': ['prima', 'dopo'], 'inversione-del-campo': ['I'],
    'pickup-chitarra': ['ora'], 'fem-autoindotta': ['ora'], 'corrente-di-spostamento': ['ora'],
  };
  for (const [id, parts] of Object.entries(signed)) {
    for (const part of parts) {
      const signs = Array.from({ length: 100 }, (_, seed) => Math.sign(value(exercise(id).instance(seed), part)));
      expect(signs.filter((s) => s > 0).length, `${id}, ${part}`).toBeGreaterThan(15);
      expect(signs.filter((s) => s < 0).length, `${id}, ${part}`).toBeGreaterThan(15);
    }
  }
});

const r3 = (x: number): number => Number(x.toPrecision(3));
test('arrotondare ogni passaggio a tre cifre non fa bocciare una risposta giusta', () => {
  // i primi 1500 semi, più i peggiori trovati su 20 000 per la spira che ruota
  for (const seed of [...Array(1501).keys(), 7276, 8134, 9657, 13973, 18731]) {
    const ring = exercise('anello-carico-rotante').instance(seed);
    const [cm, uc, omega, x] = data(ring) as [number, number, number, number];
    const current = r3(uc * 1e-6 * omega / (2 * Math.PI));
    const [R2, x2] = [r3((cm * 1e-2) ** 2), r3((x * 1e-2) ** 2)];
    const b = r3(r3(MU0 * current * R2) / r3(2 * r3(r3(R2 + x2) ** 1.5)));
    expect(checkPart(ring.parts[0]!, `${b.toExponential()} T`).state, `anello, seme ${seed}`).toBe('giusta');

    const coil = exercise('alternatore-spira-quadrata').instance(seed);
    const [side, f, field, r] = data(coil) as [number, number, number, number];
    const w = r3(2 * Math.PI * f);
    const emf = r3(r3(field * r3((side * 1e-2) ** 2)) * w);
    const i = r3(emf / r);
    const right = (id: string, x: number, unit: string) =>
      expect(checkPart(coil.parts.find((p) => p.id === id)!, `${x.toExponential()} ${unit}`).state, `alternatore, seme ${seed}, ${id}`).toBe('giusta');
    right('I', i, 'A');
    // RI² (in due passaggi o in uno), ℰI, ℰ²/R
    for (const power of [r3(r3(i * i) * r), r3(i * i * r), r3(emf * i), r3(r3(emf * emf) / r)]) {
      right('P', power, 'W');
      right('tau', r3(power / w), 'N·m');
    }
  }
});

test('dati realistici: velocità del bordo, spire per millimetro', () => {
  for (let seed = 0; seed <= 1000; seed++) {
    const disc = exercise('generatore-omopolare').instance(seed);
    expect(value(disc, 'omega') * data(disc)[0]!, `disco, seme ${seed}`).toBeLessThanOrEqual(250);
    const coil = exercise('induttanza-solenoide').instance(seed);
    const perMm = Number(/ha (\d+) spire/.exec(coil.text)![1]) / (data(coil)[1]! * 10);
    expect(perMm, `solenoide, seme ${seed}`).toBeGreaterThanOrEqual(0.5);
    expect(perMm, `solenoide, seme ${seed}`).toBeLessThanOrEqual(5);
  }
});

test('i richiami di teoria: dove mancano nei capitoli, senza dati né risultati', () => {
  const ids = FISICA.filter((e) => e.richiamo).map((e) => e.id);
  expect(ids).toEqual(expect.arrayContaining(['forza-tra-fili', 'generatore-omopolare', 'laser-industriale', 'pressione-di-radiazione']));
  for (const e of FISICA.filter((x) => x.richiamo)) {
    // solo simboli: nessuna grandezza con la sua unità, nessun numero con la virgola
    expect(e.richiamo, e.id).not.toMatch(/\{,\}|\\mathrm|\d,\d|ovest|\best\b|nord|sud/);
  }
});

test('disco di Faraday: giri e radianti non si confondono nei messaggi', () => {
  const [omega, turns] = exercise('generatore-omopolare').instance(0).parts;
  expect(checkPart(turns!, '55,3 giri/s').message).toMatch(/giri al secondo/);
  expect(checkPart(turns!, '347 rad/s').message).toMatch(/radianti al secondo/);
  expect(checkPart(omega!, '3320 min^-1').message).toMatch(/giri, non radianti/);
  expect(checkPart(omega!, '3320 min^-1').message).not.toMatch(/giri al secondo/);
  for (const a of ['3320 RPM', '3320 min^-1']) expect(checkPart(turns!, a).state, a).toBe('giusta');
});
