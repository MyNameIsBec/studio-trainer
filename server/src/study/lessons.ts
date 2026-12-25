/** Tappe della modalità "Studia": note del vault (sola lettura) + banca domande + esercizi. */
import fs from 'node:fs';
import path from 'node:path';
import {
  obsidianLink, parseStudyRef, SUBJECTS,
  type ChapterPath, type LessonStatus, type LessonStep, type LessonView, type NoteErratum, type OralPractice, type PracticeExercise, type PracticeItem, type SectionRef, type StudyLink, type SubjectProfile,
} from '@so/shared';
import { splitNote, type NoteBlock } from '../../../scripts/theory-sections.ts';
import { oralRecordId, type OralBank } from '../oral/bank.ts';
import type { ProgressStore } from '../store/db.ts';
import { toQuestionView, type TheoryBank, type TheoryQuestion } from '../theory/bank.ts';
import { selectQuiz, type LeitnerState } from '../theory/leitner.ts';
import { stillInNote, type Erratum } from './errata.ts';
import { monitorRank } from './monitor-order.ts';

/** Sotto questa soglia una sezione non regge una tappa da sola. */
const MIN_WORDS = 40;
/** Nella verifica: la domanda iniziale più al massimo queste. */
const MORE_QUESTIONS = 4;
const EXCLUDED = ["Riepilogo per l'esame", 'Autoverifica'];

/**
 * Gli approfondimenti stanno in fondo alla nota; nel capitolo 12 insegnano a scrivere gli script (argomenti, test,
 * if, for) e servono prima: dopo grep, che gli esempi usano, e prima di AWK. Solo in Sistemi Operativi.
 */
const APPROFONDIMENTI_BEFORE: Record<number, string> = { 12: '12.6' };

export type Step = Omit<LessonStep, 'link'>;

const countWords = (text: string): number => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

export const lessonMinutes = (words: number, questions: number): number => Math.max(2, Math.ceil(words / 180 + 0.5 * questions));

const askedQuestions = (available: number): number => Math.min(available, 1 + MORE_QUESTIONS);

/** Vero se `next` è una sottosezione di `sezione` o una sua sorella (7.5.4 → 7.5.5), non un altro ramo. */
function sameBranch(sezione: string, next: string): boolean {
  if (sezione === 'intro') return true;
  if (next === 'approfondimenti') return false;
  const parent = (s: string): string => s.split('.').slice(0, -1).join('.');
  return next.startsWith(`${sezione}.`) || parent(next) === parent(sezione);
}

/** Le note aprono con titolo, barra di navigazione e argomenti, chiusi da "---": non è testo da studiare. */
function withoutHeader(text: string): string {
  const rule = /^---+\s*$/m.exec(text);
  return rule ? text.slice(rule.index + rule[0].length).trim() : text;
}

const withHeading = (b: NoteBlock): string => {
  const number = b.sezione === null || b.sezione === 'approfondimenti' ? '' : b.sezione.startsWith('lab.') ? `${b.sezione.slice(4)}. ` : `${b.sezione} `;
  return [`${'#'.repeat(b.level)} ${number}${b.title}`, b.text].filter((t) => t !== '').join('\n\n');
};

interface Section {
  sezione: string;
  title: string;
  /** Testo proprio, e lo stesso con il titolo davanti per le tappe che uniscono più sezioni. */
  text: string;
  titled: string;
}

/** Le sezioni da studiare; il testo sotto un titolo senza numero resta con ciò che lo precede. */
function sectionsOf(blocks: NoteBlock[]): Section[] {
  const sections: Section[] = [];
  const intro: string[] = [];
  blocks.forEach((block, i) => {
    if (EXCLUDED.includes(block.title)) return;
    if (block.sezione !== null) {
      sections.push({ sezione: block.sezione, title: block.title, text: block.text, titled: withHeading(block) });
      return;
    }
    const isHeader = i === 0 || block.level === 1;
    const text = isHeader ? withoutHeader(block.text) : withHeading(block);
    if (text === '') return;
    const last = sections.at(-1);
    if (last) {
      last.text = `${last.text}\n\n${text}`.trim();
      last.titled += `\n\n${text}`;
    } else intro.push(text);
  });
  if (intro.length > 0) {
    const text = intro.join('\n\n');
    sections.unshift({ sezione: 'intro', title: 'Introduzione', text, titled: text });
  }
  return sections;
}

type Available = (sezioni: string[]) => number;

/** La nota di un capitolo in blocchi, numerata come vuole la materia e senza le sezioni che il profilo esclude. */
export function chapterBlocks(note: string, chapter: number, subject: SubjectProfile = SUBJECTS.so): NoteBlock[] {
  const exclude = subject.chapters[chapter - 1]?.exclude ?? [];
  return splitNote(note, subject.numbering === 'capitolo' ? chapter : undefined).filter((b) => !exclude.includes(b.title));
}

/** `available`: quante domande ha la banca per un gruppo di sezioni (contano nei minuti). */
export function buildSteps(note: string, chapter: number, available: Available = () => 0, subject: SubjectProfile = SUBJECTS.so): Step[] {
  return stepsOf(chapterBlocks(note, chapter, subject), chapter, available);
}

/** La nota di laboratorio: titoli "## 3. `fork()`", sezioni "lab.3". */
export function buildLabSteps(note: string, available: Available = () => 0): Step[] {
  return stepsOf(splitLab(note), SUBJECTS.so.lab!.chapter, available);
}

const splitLab = (note: string): NoteBlock[] => splitNote(note).map((block) => {
  const m = block.level === 2 ? /^(\d+)\.\s+(.*)$/.exec(block.title) : null;
  return m ? { ...block, sezione: `lab.${m[1]!}`, title: m[2]! } : block;
});

const SYMBOLS: Record<string, string> = { alpha: 'α', beta: 'β', lambda: 'λ', mu: 'μ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', chi: 'χ', varepsilon: 'ε' };

/** Una formula breve scritta con i caratteri normali: "\sigma^2" → "σ²". */
const plainFormula = (tex: string): string =>
  tex.replace(/\\([a-z]+)/gi, (_, name: string) => SYMBOLS[name] ?? name).replaceAll('^2', '²').replace(/[{}]/g, '');

/** I titoli si mostrano come testo semplice: senza codice né formule. */
export const plain = (title: string): string =>
  title.replaceAll('`', '').replace(/\$(?![\s$])([^$]+?)(?<!\s)\$(?!\d)/g, (_, tex: string) => plainFormula(tex));

function stepsOf(blocks: NoteBlock[], chapter: number, available: Available): Step[] {
  const sections = sectionsOf(blocks);
  const steps: Step[] = [];
  let group: Section[] = [];
  sections.forEach((section, i) => {
    group.push(section);
    const next = sections[i + 1];
    if (next && countWords(section.text) < MIN_WORDS && sameBranch(section.sezione, next.sezione)) return;
    const sezioni = group.map((s) => s.sezione);
    const named = group.length > 1 ? group.filter((s) => s.sezione !== 'intro') : group;
    steps.push({
      chapter, sezioni,
      sezione: section.sezione,
      title: named.map((s) => plain(s.title)).join(' · '),
      markdown: group.length > 1 ? group.map((s) => s.titled).join('\n\n') : section.text,
      minutes: lessonMinutes(group.reduce((n, s) => n + countWords(s.text), 0), askedQuestions(available(sezioni))),
    });
    group = [];
  });
  return steps;
}

/** Mette gli approfondimenti dove servono, se il capitolo lo chiede. */
function reorder(steps: Step[], chapter: number): Step[] {
  const extra = steps.find((s) => s.sezione === 'approfondimenti');
  const before = steps.findIndex((s) => s.sezioni.includes(APPROFONDIMENTI_BEFORE[chapter] ?? ''));
  if (!extra || before < 0) return steps;
  return [...steps.slice(0, before), extra, ...steps.slice(before).filter((s) => s !== extra)];
}

/** Errore da mostrare allo studente così com'è. */
export class StudyError extends Error {
  readonly status: 404 | 503;
  constructor(status: 404 | 503, message: string) {
    super(message);
    this.status = status;
  }
}

export interface Lessons {
  paths(): ChapterPath[];
  lesson(chapter: number, sezione: string): LessonView;
  /** La domanda, se appartiene alla tappa. */
  question(chapter: number, sezione: string, questionId: string): TheoryQuestion | null;
  /** Salva lo stato e restituisce quello in vigore: riaprire una tappa fatta non la riporta a "iniziata". */
  setStatus(chapter: number, sezione: string, status: LessonStatus): LessonStatus;
  /** Sezioni (`study`) con il titolo preso dalle note; non lancia mai. */
  links(study: string[]): StudyLink[];
}

export interface LessonsDeps {
  vaultDir: string;
  bank: TheoryBank;
  store: ProgressStore;
  exercises?: () => PracticeExercise[];
  subject?: SubjectProfile;
  oral?: OralBank;
  /** Errori noti delle note (errata.json). */
  errata?: Erratum[];
}

interface LoadedNote {
  mtimeMs: number;
  steps: Step[];
  titles: Map<string, string>;
}

interface Chapter {
  steps: Step[];
  titles: Map<string, string>;
  /** Manca la nota di laboratorio: le sue tappe non ci sono, le altre sì. */
  labError?: StudyError;
}

export function createLessons({ vaultDir, bank, store, exercises = () => [], subject = SUBJECTS.so, oral, errata = [] }: LessonsDeps): Lessons {
  const { chapters, lab } = subject;
  const cache = new Map<string, LoadedNote>();

  // Le domande di coda dei monitor (byChapter le esclude) hanno senso solo dopo il loro esercizio.
  const questionsOf = (chapter: number, sezioni: string[]): TheoryQuestion[] =>
    bank.byChapter(chapter).filter((q) => sezioni.includes(q.sezione));

  const requireVault = (): void => {
    const dir = path.join(vaultDir, path.dirname(chapters[0]!.note));
    if (!fs.existsSync(dir)) {
      throw new StudyError(503, `Cartella delle note non trovata: ${dir}. Controlla che il vault sia al suo posto, o indica dov’è con SO_VAULT_DIR.`);
    }
  };

  const loadNote = (note: string, chapter: number, split: (text: string) => NoteBlock[]): LoadedNote => {
    const file = path.join(vaultDir, note);
    let mtimeMs: number;
    let text: string;
    try {
      ({ mtimeMs } = fs.statSync(file));
      const cached = cache.get(note);
      if (cached?.mtimeMs === mtimeMs) return cached;
      text = fs.readFileSync(file, 'utf8');
    } catch {
      throw new StudyError(503, `Nota non leggibile: «${note}». Forse è stata spostata o rinominata nel vault.`);
    }
    const blocks = split(text);
    const steps = stepsOf(blocks, chapter, (sezioni) => questionsOf(chapter, sezioni).length);
    const loaded: LoadedNote = {
      mtimeMs,
      steps: subject.id === 'so' ? reorder(steps, chapter) : steps,
      titles: new Map(blocks.flatMap((b) => (b.sezione === null ? [] : [[b.sezione, plain(b.title)]]))),
    };
    cache.set(note, loaded);
    return loaded;
  };

  const load = (chapter: number): Chapter => {
    const info = chapters[chapter - 1];
    if (!info) throw new StudyError(404, `Questo capitolo non esiste: i capitoli vanno da 1 a ${chapters.length}.`);
    requireVault();
    const theory = loadNote(info.note, chapter, (text) => chapterBlocks(text, chapter, subject));
    if (chapter !== lab?.chapter) return theory;
    try {
      const practical = loadNote(lab.note, chapter, splitLab);
      const extra = theory.steps.findIndex((s) => s.sezione === 'approfondimenti');
      const at = extra < 0 ? theory.steps.length : extra;
      return { steps: [...theory.steps.slice(0, at), ...practical.steps, ...theory.steps.slice(at)], titles: new Map([...theory.titles, ...practical.titles]) };
    } catch (e) {
      if (!(e instanceof StudyError)) throw e;
      return { ...theory, labError: e };
    }
  };

  const find = (chapter: number, sezione: string): { step: Step; steps: Step[] } => {
    const { steps, labError } = load(chapter);
    const step = steps.find((s) => s.sezioni.includes(sezione));
    if (step) return { step, steps };
    const isLab = sezione.startsWith('lab.');
    if (isLab && labError) throw labError;
    const note = isLab && chapter === lab?.chapter ? lab.note : chapters[chapter - 1]!.note;
    throw new StudyError(404, `La sezione «${sezione}» non c’è nella nota «${path.basename(note, '.md')}»: forse è stata rinominata.`);
  };

  /** Le voci sulla tappa, finché la nota contiene ancora ciò che citano. */
  const errataOf = ({ chapter, sezioni, title, markdown }: Step): NoteErratum[] =>
    errata.flatMap(({ tipo, capitolo, sezioni: about = [], nota, giusto }) => {
      const here = capitolo === chapter ? about.filter((s) => sezioni.includes(s)) : [];
      return here.length > 0 && stillInNote(nota, `${title}\n${markdown}`) ? [{ tipo, sezioni: here, nota, giusto }] : [];
    }).sort((a, b) => Number(a.tipo === 'precisazione') - Number(b.tipo === 'precisazione'));

  /** Prima le mai viste, poi quelle da ripassare: nell'ordine del quiz. */
  const askOrder = (questions: TheoryQuestion[], boxes: Map<string, LeitnerState>): TheoryQuestion[] => {
    const byId = new Map(questions.map((q) => [q.id, q]));
    const ids = selectQuiz([...byId.keys()], boxes, new Date().toISOString(), questions.length);
    return [...ids.filter((id) => !boxes.has(id)), ...ids.filter((id) => boxes.has(id))].map((id) => byId.get(id)!);
  };

  /** Posto di ogni sezione nel percorso, per chiave "capitolo/sezione". */
  const pathOrder = (): Map<string, number> => {
    const order = new Map<string, number>();
    for (const { n } of chapters) {
      try {
        load(n).steps.forEach((s, i) => s.sezioni.forEach((x) => order.set(`${n}/${x}`, n * 1000 + i)));
      } catch (e) {
        if (!(e instanceof StudyError)) throw e;
      }
    }
    return order;
  };

  // I monitor vanno nell'ordine esplicito, dopo gli altri esercizi alla pari: il confronto resta totale.
  const simplicity = (ex: PracticeExercise): number => (ex.kind === 'monitor' ? 1 + monitorRank(ex.id) : 0);

  /**
   * Gli esercizi e le domande d'orale che usano la tappa. Sono pronti quelli di cui è l'ultima sezione nel percorso:
   * prima i non superati, poi secondo `simple`, poi quelli che chiedono meno altre sezioni, poi quelli per cui la
   * tappa è più centrale. In coda gli altri.
   */
  const usesOf = <T extends { study?: string[] }>({ chapter, sezioni }: Step, all: T[], isPassed: (x: T) => boolean, order: Map<string, number>, simple: (x: T) => number = () => 0): { use: T; passed: boolean; after: SectionRef | null }[] => {
    // Una sezione che non si trova più non deve trattenere un esercizio per sempre.
    const position = (r: SectionRef): number => order.get(`${r.chapter}/${r.sezione}`) ?? -1;
    const here = position({ chapter, sezione: sezioni[0]! });
    return all
      .flatMap((ex) => {
        const refs = (ex.study ?? []).flatMap((ref) => parseStudyRef(ref) ?? []);
        const rank = refs.findIndex((r) => r.chapter === chapter && sezioni.includes(r.sezione));
        if (rank < 0) return [];
        const last = refs.map((ref) => ({ ref, at: position(ref) })).reduce((a, b) => (b.at > a.at ? b : a));
        const others = refs.filter((r) => r.chapter !== chapter || !sezioni.includes(r.sezione)).length;
        const late = last.at > here;
        return [{ item: { use: ex, passed: isPassed(ex), after: late ? last.ref : null }, at: late ? last.at : 0, others, rank }];
      })
      .sort((a, b) => a.at - b.at || Number(a.item.passed) - Number(b.item.passed) || simple(a.item.use) - simple(b.item.use)
        || a.others - b.others || a.rank - b.rank)
      .map((x) => x.item);
  };
  /** Gli esercizi tenuti da parte per una prova finale solo se la tappa non ha altra pratica. */
  const practiceOf = (step: Step, all: PracticeExercise[], passed: Set<string>, order: Map<string, number>): PracticeItem[] => {
    const items = usesOf(step, all, (ex) => passed.has(`${ex.kind}/${ex.id}`), order, simplicity).map(({ use, ...state }) => ({ ...use, ...state }));
    return items.every((p) => p.held) ? items : items.filter((p) => !p.held);
  };
  /** Superata qui vuol dire che l'ultima volta è andata bene: una risposta a voce si dimentica. */
  const oralOf = (step: Step, order: Map<string, number>): OralPractice[] => {
    const boxes = store.allBoxes();
    return usesOf(step, oral?.list() ?? [], (q) => (boxes.get(oralRecordId(q.id))?.box ?? 1) > 1, order)
      .map(({ use: { id, question, minutes }, ...state }) => ({ id, question, minutes, ...state }));
  };

  /** Gli approfondimenti sono facoltativi, tranne quelli che servono a un esercizio. */
  const isOptional = (chapter: number, sezione: string, all: PracticeExercise[]): boolean =>
    sezione === 'approfondimenti' && !all.some((ex) => ex.study?.includes(`${chapter}.approfondimenti`));
  // "(non nel PDF)" fa pensare a qualcosa che si può saltare.
  const titleOf = (step: Step, optional: boolean): string => (step.sezione === 'approfondimenti' && !optional ? 'Approfondimenti' : step.title);

  const passedExercises = (): Set<string> =>
    new Set(store.listAttempts().filter((a) => a.outcome === 'pass')
      // Il calcolo registra `numeric` con id "calc:<id>"; qui l'esercizio è "calc/<id>".
      .map((a) => (a.kind === 'numeric' && a.exerciseId.startsWith('calc:') ? a.exerciseId.replace(':', '/') : `${a.kind}/${a.exerciseId}`)));
  const records = () => new Map(store.listLessons().map((r) => [`${r.chapter}/${r.sezione}`, r]));

  return {
    paths() {
      requireVault();
      const all = exercises();
      const passed = passedExercises();
      const saved = records();
      const order = pathOrder();
      return chapters.map(({ n, title }): ChapterPath => {
        try {
          const { steps, labError } = load(n);
          return {
            chapter: n, title, ...(labError && { problem: labError.message }),
            steps: steps.map((s) => {
              const r = saved.get(`${n}/${s.sezione}`);
              const optional = isOptional(n, s.sezione, all);
              return {
                sezione: s.sezione, sezioni: s.sezioni, title: titleOf(s, optional), minutes: s.minutes, optional,
                status: r?.status ?? 'da-fare', ...(r && r.status !== 'da-fare' && { at: r.at }),
                questions: questionsOf(n, s.sezioni).length, practice: practiceOf(s, all, passed, order).filter((p) => p.after === null && !p.held).length,
              };
            }),
          };
        } catch (e) {
          if (!(e instanceof StudyError)) throw e;
          return { chapter: n, title, steps: [], problem: e.message };
        }
      });
    },
    lesson(chapter, sezione) {
      const { step, steps } = find(chapter, sezione);
      const ordered = askOrder(questionsOf(chapter, step.sezioni), store.allBoxes());
      // In un vero/falso "sbagliato" rivela già la risposta: per iniziare si preferisce la scelta multipla.
      const first = ordered.find((q) => q.type === 'mcq') ?? ordered[0];
      const asked = first ? [first, ...ordered.filter((q) => q !== first)].slice(0, askedQuestions(ordered.length)) : [];
      const check = asked.map((q) => toQuestionView(q, chapter));
      const i = steps.indexOf(step);
      const next = steps[i + 1]?.sezione ?? null;
      const all = exercises();
      const optional = isOptional(chapter, step.sezione, all);
      const order = pathOrder();
      const spoken = oralOf(step, order);
      const wrong = errataOf(step);
      return {
        ...step, ...(wrong.length > 0 && { errata: wrong }),
        title: titleOf(step, optional), optional,
        link: obsidianLink(lab && step.sezione.startsWith('lab.') ? lab.note : chapters[chapter - 1]!.note),
        status: records().get(`${chapter}/${step.sezione}`)?.status ?? 'da-fare',
        pretest: check[0] ?? null,
        check,
        practice: practiceOf(step, all, passedExercises(), order),
        ...(spoken.length > 0 && { oral: spoken }),
        prev: steps[i - 1]?.sezione ?? null,
        next, nextOptional: next !== null && isOptional(chapter, next, all),
      };
    },
    question(chapter, sezione, questionId) {
      return questionsOf(chapter, find(chapter, sezione).step.sezioni).find((q) => q.id === questionId) ?? null;
    },
    setStatus(chapter, sezione, status) {
      const { step } = find(chapter, sezione);
      const current = records().get(`${chapter}/${step.sezione}`)?.status;
      if (current === 'fatta' && status === 'iniziata') return current;
      store.setLesson({ chapter, sezione: step.sezione, status, at: new Date().toISOString() });
      return status;
    },
    links(study) {
      return study.flatMap((ref) => {
        const parsed = parseStudyRef(ref);
        if (!parsed) return [];
        let title: string | null = null;
        try {
          title = load(parsed.chapter).titles.get(parsed.sezione) ?? null;
        } catch (e) {
          if (!(e instanceof StudyError)) throw e;
        }
        return [{ ...parsed, title }];
      });
    },
  };
}
