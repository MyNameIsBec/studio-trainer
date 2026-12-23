/** Tappe della modalità "Studia": note del vault (sola lettura) + banca domande + esercizi. */
import fs from 'node:fs';
import path from 'node:path';
import {
  CHAPTERS, obsidianLink, parseStudyRef,
  type ChapterPath, type ExerciseSummary, type LessonStatus, type LessonStep, type LessonView, type PracticeItem, type StudyLink,
} from '@so/shared';
import { extractSections, splitNote, type NoteBlock } from '../../../scripts/theory-sections.ts';
import type { ProgressStore } from '../store/db.ts';
import { toQuestionView, type TheoryBank, type TheoryQuestion } from '../theory/bank.ts';
import { selectQuiz, type LeitnerState } from '../theory/leitner.ts';

/** Sotto questa soglia una sezione non regge una tappa da sola. */
const MIN_WORDS = 40;
/** Nella verifica: la domanda iniziale più al massimo queste. */
const MORE_QUESTIONS = 4;
const EXCLUDED = ["Riepilogo per l'esame", 'Autoverifica'];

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
  const number = b.sezione === null || b.sezione === 'approfondimenti' ? '' : `${b.sezione} `;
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
function sectionsOf(note: string): Section[] {
  const sections: Section[] = [];
  const intro: string[] = [];
  splitNote(note).forEach((block, i) => {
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

/** `available`: quante domande ha la banca per un gruppo di sezioni (contano nei minuti). */
export function buildSteps(note: string, chapter: number, available: (sezioni: string[]) => number = () => 0): Step[] {
  const sections = sectionsOf(note);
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
      title: named.map((s) => s.title).join(' · '),
      markdown: group.length > 1 ? group.map((s) => s.titled).join('\n\n') : section.text,
      minutes: lessonMinutes(group.reduce((n, s) => n + countWords(s.text), 0), askedQuestions(available(sezioni))),
    });
    group = [];
  });
  return steps;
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
  exercises?: () => ExerciseSummary[];
}

interface LoadedNote {
  mtimeMs: number;
  steps: Step[];
  titles: Map<string, string>;
}

export function createLessons({ vaultDir, bank, store, exercises = () => [] }: LessonsDeps): Lessons {
  const cache = new Map<number, LoadedNote>();

  // Le domande di coda dei monitor (byChapter le esclude) hanno senso solo dopo il loro esercizio.
  const questionsOf = (chapter: number, sezioni: string[]): TheoryQuestion[] =>
    bank.byChapter(chapter).filter((q) => sezioni.includes(q.sezione));

  const requireVault = (): void => {
    const dir = path.join(vaultDir, path.dirname(CHAPTERS[0]!.note));
    if (!fs.existsSync(dir)) {
      throw new StudyError(503, `Cartella delle note non trovata: ${dir}. Controlla che il vault sia al suo posto, o indica dov’è con SO_VAULT_DIR.`);
    }
  };

  const load = (chapter: number): LoadedNote => {
    const info = CHAPTERS[chapter - 1];
    if (!info) throw new StudyError(404, `Questo capitolo non esiste: i capitoli vanno da 1 a ${CHAPTERS.length}.`);
    requireVault();
    const file = path.join(vaultDir, info.note);
    try {
      const { mtimeMs } = fs.statSync(file);
      const cached = cache.get(chapter);
      if (cached?.mtimeMs === mtimeMs) return cached;
      const note = fs.readFileSync(file, 'utf8');
      const loaded: LoadedNote = {
        mtimeMs,
        steps: buildSteps(note, chapter, (sezioni) => questionsOf(chapter, sezioni).length),
        titles: new Map(extractSections(note).map((s) => [s.sezione, s.title])),
      };
      cache.set(chapter, loaded);
      return loaded;
    } catch {
      throw new StudyError(503, `Nota non leggibile: «${info.note}». Forse è stata spostata o rinominata nel vault.`);
    }
  };

  const find = (chapter: number, sezione: string): { step: Step; steps: Step[] } => {
    const { steps } = load(chapter);
    const step = steps.find((s) => s.sezioni.includes(sezione));
    if (step) return { step, steps };
    throw new StudyError(404, `La sezione «${sezione}» non c’è nella nota «${path.basename(CHAPTERS[chapter - 1]!.note, '.md')}»: forse è stata rinominata.`);
  };

  /** Prima le mai viste, poi quelle da ripassare: nell'ordine del quiz. */
  const askOrder = (questions: TheoryQuestion[], boxes: Map<string, LeitnerState>): TheoryQuestion[] => {
    const byId = new Map(questions.map((q) => [q.id, q]));
    const ids = selectQuiz([...byId.keys()], boxes, new Date().toISOString(), questions.length);
    return [...ids.filter((id) => !boxes.has(id)), ...ids.filter((id) => boxes.has(id))].map((id) => byId.get(id)!);
  };

  /** Prima i non superati, poi quelli per cui la tappa è più centrale. */
  const practiceOf = ({ chapter, sezioni }: Step, all: ExerciseSummary[], passed: Set<string>): PracticeItem[] =>
    all
      .map((ex) => ({
        ex,
        rank: (ex.study ?? []).findIndex((ref) => {
          const r = parseStudyRef(ref);
          return r?.chapter === chapter && sezioni.includes(r.sezione);
        }),
      }))
      .filter((x) => x.rank >= 0)
      .map(({ ex, rank }) => ({ item: { ...ex, passed: passed.has(`${ex.kind}/${ex.id}`) }, rank }))
      .sort((a, b) => Number(a.item.passed) - Number(b.item.passed) || a.rank - b.rank)
      .map((x) => x.item);

  const passedExercises = (): Set<string> =>
    new Set(store.listAttempts().filter((a) => a.outcome === 'pass').map((a) => `${a.kind}/${a.exerciseId}`));
  const records = () => new Map(store.listLessons().map((r) => [`${r.chapter}/${r.sezione}`, r]));

  return {
    paths() {
      requireVault();
      const all = exercises();
      const passed = passedExercises();
      const saved = records();
      return CHAPTERS.map(({ n, title }): ChapterPath => {
        try {
          return {
            chapter: n, title,
            steps: load(n).steps.map((s) => {
              const r = saved.get(`${n}/${s.sezione}`);
              return {
                sezione: s.sezione, sezioni: s.sezioni, title: s.title, minutes: s.minutes,
                status: r?.status ?? 'da-fare', ...(r && r.status !== 'da-fare' && { at: r.at }),
                questions: questionsOf(n, s.sezioni).length, practice: practiceOf(s, all, passed).length,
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
      return {
        ...step,
        link: obsidianLink(CHAPTERS[chapter - 1]!.note),
        status: records().get(`${chapter}/${step.sezione}`)?.status ?? 'da-fare',
        pretest: check[0] ?? null,
        check,
        practice: practiceOf(step, exercises(), passedExercises()),
        prev: steps[i - 1]?.sezione ?? null,
        next: steps[i + 1]?.sezione ?? null,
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
