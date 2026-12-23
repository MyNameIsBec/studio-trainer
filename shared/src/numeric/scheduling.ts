import { mulberry32, pick, randInt } from '../rng.ts';
import { asRecord } from './types.ts';
import type { Difficulty, FieldResult, NumericModule, Step } from './types.ts';

export type SchedAlgo = 'FIFO' | 'RR' | 'SPF' | 'HRRN' | 'SRT' | 'MLFQ';
export const SCHED_ALGOS: readonly SchedAlgo[] = ['FIFO', 'RR', 'SPF', 'HRRN', 'SRT', 'MLFQ'];

export interface Proc { id: string; arrival: number; burst: number }
export interface SchedInstance { algo: SchedAlgo; procs: Proc[]; quantum?: number; mlfqQuanta?: number[] }
export interface ProcStats { completion: number; turnaround: number; waiting: number; response: number }
export interface SchedSolution {
  timeline: (string | null)[];
  perProc: Record<string, ProcStats>;
  avg: { turnaround: number; waiting: number; response: number };
}
export interface SchedAnswer {
  timeline: (string | null)[];
  perProc: Record<string, Partial<ProcStats>>;
  avg: Partial<SchedSolution['avg']>;
}

interface Task extends Proc { left: number; level: number; start: number; completion: number }

const isInt = (x: number | undefined, min: number) => x !== undefined && Number.isInteger(x) && x >= min;

/** Ordine di arrivo, poi id: è anche il criterio di spareggio di tutte le politiche. */
const byArrival = (a: Proc, b: Proc) => a.arrival - b.arrival || a.id.localeCompare(b.id, 'it', { numeric: true });

/** Quanti per livello: uno per RR, uno per coda nel multilivello, nessuno per le altre politiche. */
function quantaOf(i: SchedInstance): number[] | null {
  if (i.algo !== 'RR' && i.algo !== 'MLFQ') return null;
  const quanta = i.algo === 'RR' ? [i.quantum] : i.mlfqQuanta ?? [];
  if (quanta.length === 0 || !quanta.every(q => isInt(q, 1)))
    throw new RangeError(`${i.algo}: quanto mancante o non valido`);
  return quanta as number[];
}

/** Criterio principale di SPF, HRRN e SRT: negativo se `a` va scelto prima di `b`, 0 se serve lo spareggio. */
function criterion(algo: SchedAlgo, t: number, a: Task, b: Task): number {
  if (algo === 'SPF') return a.burst - b.burst;
  if (algo === 'SRT') return a.left - b.left;
  // (attesa+burst)/burst più alto, confrontato con prodotti incrociati per evitare i decimali
  if (algo === 'HRRN') return (t - b.arrival + b.burst) * a.burst - (t - a.arrival + a.burst) * b.burst;
  return 0;
}

const compare = (algo: SchedAlgo, t: number, a: Task, b: Task) => criterion(algo, t, a, b) || byArrival(a, b);

/** Come è stato deciso il pareggio fra il vincitore e il migliore degli altri. */
const tieBreak = (winner: Proc, other: Proc) =>
  winner.arrival === other.arrival ? ' — a parità di arrivo, id minore' : ' — a parità, vince chi è arrivato prima';

export function solveScheduling(i: SchedInstance): SchedSolution & { steps: Step[] } {
  const { algo } = i;
  if (!i.procs.every(p => isInt(p.arrival, 0) && isInt(p.burst, 1)) || new Set(i.procs.map(p => p.id)).size !== i.procs.length)
    throw new RangeError('processi non validi: id distinti, arrivo >= 0 e burst >= 1 interi');
  const quanta = quantaOf(i);
  const tasks: Task[] = [...i.procs].sort(byArrival)
    .map(p => ({ ...p, left: p.burst, level: 0, start: -1, completion: -1 }));
  const queues: Task[][] = Array.from({ length: quanta?.length ?? 1 }, () => []);
  const timeline: (string | null)[] = [];
  const steps: Step[] = [];

  const names = (q: Task[]) => `[${q.map(p => p.id).join(', ')}]`;
  // FIFO, RR e MLFQ mostrano le code nel loro ordine; le altre i pronti in ordine di arrivo
  const lists = () => {
    if (algo === 'MLFQ') return queues.map((q, k) => `L${k + 1}: ${names(q)}`).join('  ');
    if (algo === 'FIFO' || algo === 'RR') return `coda: ${names(queues[0]!)}`;
    return `pronti: ${names([...queues[0]!].sort(byArrival))}`;
  };
  const state = () => `CPU: ${running?.id ?? 'libera'}  ${lists()}`;
  const log = (t: number, text: string) => steps.push({ text: `t=${t}: ${text} — ${state()}` });

  let running: Task | null = null;
  let used = 0; // unità consumate del quanto corrente
  let idle = false;
  let arrived = 0;
  let done = 0;

  for (let t = 0; done < tasks.length; t++) {
    // 1. prima entrano in coda i nuovi arrivati...
    const arrivedBefore = arrived;
    while (arrived < tasks.length && tasks[arrived]!.arrival === t) {
      const p = tasks[arrived++]!;
      queues[0]!.push(p);
      log(t, `arriva ${p.id} (burst ${p.burst})`);
    }

    // 2. ...poi l'eventuale processo interrotto
    if (running) {
      const p: Task = running;
      if (quanta && used === quanta[p.level]) {
        const from = p.level;
        p.level = Math.min(p.level + 1, queues.length - 1);
        queues[p.level]!.push(p);
        running = null;
        const where = algo !== 'MLFQ' ? 'torna in fondo alla coda'
          : p.level > from ? `${p.id} scende in L${p.level + 1}` : `resta nell'ultimo livello L${p.level + 1}`;
        log(t, `quanto esaurito per ${p.id} (residuo ${p.left}), ${where}`);
      } else if (queues.slice(0, p.level).some(q => q.length > 0)) {
        queues[p.level]!.push(p);
        running = null;
        log(t, `${p.id} (residuo ${p.left}) è interrotto da un processo di livello superiore e torna in fondo a L${p.level + 1}`);
      } else if (algo === 'SRT') {
        const [best, second] = [...queues[0]!].sort((a, b) => compare(algo, t, a, b));
        if (best && best.left < p.left) {
          queues[0]!.splice(queues[0]!.indexOf(best), 1);
          queues[0]!.push(p);
          running = best;
          if (best.start < 0) best.start = t;
          const tie = second && second.left === best.left ? tieBreak(best, second) : '';
          log(t, `${best.id} (residuo ${best.left}) interrompe ${p.id} (residuo ${p.left})${tie}`);
        } else if (arrived > arrivedBefore) {
          const equal = best?.left === p.left ? ' (a parità non si interrompe)' : '';
          log(t, `${p.id} (residuo ${p.left}) continua: nessun pronto ha residuo minore${equal}`);
        }
      }
    }

    // 3. scelta del prossimo processo
    if (!running) {
      const queue = queues.find(q => q.length > 0);
      if (queue) {
        let why = '';
        let tie = '';
        if (algo === 'SPF' || algo === 'HRRN' || algo === 'SRT') {
          queue.sort((a, b) => compare(algo, t, a, b));
          if (queue.length > 1) {
            if (criterion(algo, t, queue[0]!, queue[1]!) === 0) tie = tieBreak(queue[0]!, queue[1]!);
            why = ' — ' + queue.map(p => {
              if (algo === 'SPF') return `${p.id} burst ${p.burst}`;
              if (algo === 'SRT') return `${p.id} residuo ${p.left}`;
              const wait = t - p.arrival;
              return `${p.id} (${wait}+${p.burst})/${p.burst} = ${((wait + p.burst) / p.burst).toFixed(2)}`;
            }).join(', ');
          }
        }
        const p: Task = queue.shift()!;
        // nelle code FIFO due arrivati insieme e mai eseguiti sono in ordine di id
        const twin = p.start < 0 ? queue.find(q => q.start < 0 && q.arrival === p.arrival) : undefined;
        if (twin && (algo === 'FIFO' || quanta)) tie = tieBreak(p, twin);
        running = p;
        used = 0;
        if (p.start < 0) p.start = t;
        const level = algo === 'MLFQ' ? ` da L${p.level + 1} con quanto ${quanta![p.level]}` : '';
        log(t, `${p.id} va in esecuzione${level}${why}${tie}`);
      }
    }

    if (!running) {
      if (!idle) log(t, 'nessun processo pronto, CPU inattiva');
      idle = true;
      timeline.push(null);
      continue;
    }
    idle = false;

    const p: Task = running;
    timeline.push(p.id);
    used++;
    if (--p.left === 0) {
      p.completion = t + 1;
      done++;
      running = null;
      log(t + 1, `${p.id} termina`);
    }
  }

  const perProc: Record<string, ProcStats> = {};
  for (const p of tasks) {
    const turnaround = p.completion - p.arrival;
    perProc[p.id] = { completion: p.completion, turnaround, waiting: turnaround - p.burst, response: p.start - p.arrival };
  }
  const mean = (key: keyof ProcStats) =>
    Math.round(tasks.reduce((sum, p) => sum + perProc[p.id]![key], 0) / (tasks.length || 1) * 100) / 100;
  const avg = { turnaround: mean('turnaround'), waiting: mean('waiting'), response: mean('response') };

  steps.push({
    text: 'Turnaround = completamento − arrivo; attesa = turnaround − burst; risposta = primo istante in CPU − arrivo.',
    table: [
      ['Processo', 'Arrivo', 'Burst', 'Completamento', 'Turnaround', 'Attesa', 'Risposta'],
      ...tasks.map(p => {
        const s = perProc[p.id]!;
        return [p.id, p.arrival, p.burst, s.completion, s.turnaround, s.waiting, s.response].map(String);
      }),
    ],
  });
  const sumOf = (key: keyof ProcStats) => `(${tasks.map(p => perProc[p.id]![key]).join(' + ')}) / ${tasks.length}`;
  steps.push({
    text: `Medie: turnaround ${sumOf('turnaround')} = ${avg.turnaround}; attesa ${sumOf('waiting')} = ${avg.waiting}; `
      + `risposta ${sumOf('response')} = ${avg.response}.`,
  });

  return { timeline, perProc, avg, steps };
}

const STAT_KEYS = ['completion', 'turnaround', 'waiting', 'response'] as const;
const AVG_KEYS = ['turnaround', 'waiting', 'response'] as const;
const AVG_TOLERANCE = 0.01;

function numberField(field: string, expected: number, actual: unknown, tolerance: number): FieldResult {
  // solo numeri veri: '' e null non devono valere 0
  const value = typeof actual === 'number' && Number.isFinite(actual) ? actual : null;
  return {
    field,
    expected: String(expected),
    actual: value === null ? '' : String(value),
    ok: value !== null && Math.abs(value - expected) <= tolerance + 1e-9,
  };
}

function grade(i: SchedInstance, answer: SchedAnswer): FieldResult[] {
  const solution = solveScheduling(i);
  const out: FieldResult[] = [];
  const given = asRecord(answer);
  const timeline: unknown[] = Array.isArray(given.timeline) ? given.timeline : [];
  for (let t = 0; t < Math.max(solution.timeline.length, timeline.length); t++) {
    const expected = solution.timeline[t] ?? '-';
    const cell = timeline[t];
    // null = CPU inattiva; una casella mancante o di altro tipo non lo è
    const actual = cell === null ? '-' : typeof cell === 'string' ? cell : '';
    out.push({ field: `timeline[${t}]`, expected, actual, ok: actual === expected });
  }
  for (const p of i.procs) {
    const stats = asRecord(asRecord(given.perProc)[p.id]);
    for (const key of STAT_KEYS) out.push(numberField(`${p.id}.${key}`, solution.perProc[p.id]![key], stats[key], 0));
  }
  const avg = asRecord(given.avg);
  for (const key of AVG_KEYS) out.push(numberField(`avg.${key}`, solution.avg[key], avg[key], AVG_TOLERANCE));
  return out;
}

function convention(i: SchedInstance): string[] {
  const rules: Record<SchedAlgo, string[]> = {
    FIFO: ['FIFO, senza preemption: va in esecuzione il processo in testa alla coda dei pronti.'],
    RR: [
      `Round Robin con quanto q = ${i.quantum}: chi esaurisce il quanto torna in fondo alla coda.`,
      'Se all\'istante t arriva un processo mentre scade un quanto, il nuovo arrivato entra in coda prima del processo appena interrotto.',
    ],
    SPF: ['SPF, senza preemption: quando la CPU si libera viene scelto il processo pronto con il burst più breve.'],
    HRRN: ['HRRN, senza preemption: viene scelto il rapporto (attesa + burst) / burst più alto, calcolato al momento della scelta.'],
    SRT: [
      'SRT, con preemption: è in esecuzione il processo con il tempo residuo più breve.',
      'A parità di tempo residuo il processo in esecuzione non viene interrotto.',
    ],
    MLFQ: [
      `Code multilivello a retroazione: ${(i.mlfqQuanta ?? []).map((q, k) => `L${k + 1} q = ${q}`).join(', ')}. `
        + 'Ogni livello è FIFO, l\'ultimo è Round Robin.',
      'Un nuovo processo entra in L1; chi esaurisce il quanto scende di un livello (nell\'ultimo resta), anche se nello stesso istante arriva un altro processo.',
      'Priorità stretta: un arrivo in un livello superiore interrompe subito il processo in esecuzione, che torna in fondo al proprio livello (senza declassamento) e al turno successivo riceve un quanto intero.',
      'Nessun aging: un processo non risale mai di livello.',
      'Con il quanto e la retrocessione, nei livelli superiori FIFO e Round Robin danno lo stesso risultato: chi esaurisce il quanto lascia comunque il livello.',
    ],
  };
  return [
    ...rules[i.algo],
    'Spareggi (scelte equivalenti o arrivi simultanei): per ordine di arrivo, poi per id.',
    'La casella t della timeline è l\'unità di tempo [t, t+1); il context switch ha costo zero.',
    'Tempo di risposta = primo istante in esecuzione − arrivo; medie arrotondate a 2 decimali.',
  ];
}

/** Processi, burst massimo, arrivo massimo per difficoltà. */
const LIMITS: Record<Difficulty, { n: number; burst: number; arrival: number }> = {
  1: { n: 3, burst: 5, arrival: 4 },
  2: { n: 4, burst: 8, arrival: 8 },
  3: { n: 5, burst: 10, arrival: 12 },
};

function generate(seed: number, d: Difficulty): SchedInstance {
  const rng = mulberry32(seed);
  const { n, burst, arrival } = LIMITS[d];
  // di norma il primo processo arriva a 0; circa una volta su cinque la CPU parte inattiva (tranello)
  const idleStart = rng() < 0.2;
  const arrivals = Array.from({ length: n }, () => randInt(rng, idleStart ? 1 : 0, arrival)).sort((a, b) => a - b);
  if (!idleStart) arrivals[0] = 0;
  const procs = arrivals.map((a, k) => ({ id: `P${k + 1}`, arrival: a, burst: randInt(rng, 1, burst) }));
  // quantum e mlfqQuanta sempre presenti: chi chiama può cambiare algo dopo la generazione
  return {
    algo: pick(rng, SCHED_ALGOS),
    procs,
    quantum: randInt(rng, 1, 4),
    mlfqQuanta: [...pick(rng, [[1, 2, 4], [2, 4, 8]])],
  };
}

/** Nessun algoritmo manca per più di qualche decina di seed di fila. */
const MAX_TRIES = 1000;

/**
 * L'istanza dell'esercizio di una simulazione, uguale per server e pagina: la prima di difficoltà 2 con
 * l'algoritmo chiesto a partire da `seed`. Si rigenera, senza ritoccare i campi, come fa la pagina degli esercizi.
 */
export function examScheduling({ seed, algo }: { seed: number; algo: SchedAlgo }): SchedInstance {
  for (let k = 0; k < MAX_TRIES; k++) {
    const i = generate(seed + k, 2);
    if (i.algo === algo) return i;
  }
  throw new Error(`nessun esercizio di scheduling «${algo}» a partire dal seed ${seed}`);
}

export const scheduling: NumericModule<SchedInstance, SchedSolution, SchedAnswer> = {
  id: 'scheduling',
  chapter: 13,
  generate,
  solve: solveScheduling,
  grade,
  convention,
};
