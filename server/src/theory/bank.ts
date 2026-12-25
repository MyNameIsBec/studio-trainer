/** Banca delle domande di teoria: caricamento e validazione di content/theory/*.json. */
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { SUBJECTS, type ExamTopicId, type SubjectProfile, type TheoryQuestionView } from '@so/shared';

const questionSchema = ({ topics }: SubjectProfile) => z.strictObject({
  id: z.string(),
  type: z.enum(['mcq', 'tf']),
  sezione: z.string(),
  origine: z.enum(['sezione', 'autoverifica', 'simulazione', 'esame']),
  stem: z.string().min(1),
  options: z.array(z.string().min(1)),
  correct: z.array(z.number().int()),
  spiegazione: z.string().min(20),
  // Il tipo elenca gli argomenti di Sistemi Operativi; a decidere quali sono validi è il profilo della materia.
  topic: z.custom<ExamTopicId>((id) => topics.some((t) => t.id === id), 'argomento sconosciuto').optional(),
  monitor: z.string().min(1).optional(),
  exercise: z.string().min(1).optional(),
});

const EXTRA_ID = /^x\d{2}-q\d{3}$/;
/** Le domande extra sono «non nel PDF»: non muovono il capitolo a cui sono appese. */
export const isExtraQuestion = (id: string): boolean => EXTRA_ID.test(id);

/** I file di domande di una materia: capitoli, argomenti e laboratorio sono quelli del suo profilo. */
export const theoryFileSchema = (subject: SubjectProfile) => z
  .strictObject({
    chapter: z.number().int().min(1).max(subject.chapters.length),
    title: z.string().min(1),
    note: z.string().min(1),
    extra: z.boolean().optional(),
    questions: z.array(questionSchema(subject)),
  })
  .superRefine((file, ctx) => {
    const extra = file.extra === true;
    file.questions.forEach((q, i) => {
      const fail = (field: string, message: string) =>
        ctx.addIssue({ code: 'custom', path: ['questions', i, field], message: `${q.id}: ${message}` });

      const prefix = extra ? EXTRA_ID : new RegExp(`^c${String(file.chapter).padStart(2, '0')}-q\\d{3}$`);
      if (!prefix.test(q.id)) fail('id', extra ? 'atteso xNN-qNNN' : 'atteso cNN-qNNN con NN = capitolo del file');

      const distinct = new Set(q.correct).size === q.correct.length;
      if (q.type === 'tf') {
        if (q.options.length !== 2 || q.options[0] !== 'Vero' || q.options[1] !== 'Falso') fail('options', 'vero/falso richiede ["Vero","Falso"]');
        if (q.correct.length !== 1 || (q.correct[0] !== 0 && q.correct[0] !== 1)) fail('correct', 'atteso [0] o [1]');
      } else {
        if (q.options.length !== 4 || new Set(q.options).size !== 4) fail('options', 'servono 4 opzioni distinte');
        if (q.correct.length < 1 || q.correct.length > 3 || !distinct || q.correct.some((c) => c < 0 || c > 3))
          fail('correct', 'servono da 1 a 3 indici distinti in 0..3');
      }

      const sezioneOk = extra ? q.sezione === 'extra' : q.sezione === 'approfondimenti' || /^\d+(\.\d+)*$/.test(q.sezione)
        || (file.chapter === subject.lab?.chapter && /^lab\.\d+$/.test(q.sezione));
      if (!sezioneOk) fail('sezione', `sezione non valida: ${q.sezione}`);

      const topic = subject.topics.find((t) => t.id === q.topic);
      if (extra && !topic) fail('topic', 'nell’insieme extra il topic è obbligatorio');
      if (topic && (topic.extra ?? false) !== extra) fail('topic', `${topic.id}: gli argomenti extra stanno solo negli insiemi extra`);
      if (topic && topic.chapter !== file.chapter) fail('topic', `${topic.id} è del capitolo ${topic.chapter}, non ${file.chapter}`);

      if (q.monitor !== undefined && (subject.id !== 'so' || extra || file.chapter !== 10 || q.type !== 'mcq'))
        fail('monitor', 'le domande di coda sono solo mcq del capitolo 10');
      if (q.exercise !== undefined && (subject.id === 'so' || extra))
        fail('exercise', 'le domande di un esercizio non valgono in Sistemi Operativi né negli insiemi extra');
    });
  });

export const TheoryFileSchema = theoryFileSchema(SUBJECTS.so);

export interface TheoryQuestion extends Omit<TheoryQuestionView, 'chapter' | 'multiple'> {
  origine: 'sezione' | 'autoverifica' | 'simulazione' | 'esame';
  correct: number[];
  spiegazione: string;
}

export interface TheoryBank {
  /** Solo file non extra; `count` esclude le domande di coda dei monitor e degli esercizi. */
  chapters(): { chapter: number; title: string; count: number }[];
  /** Esclude extra e domande di coda. */
  byChapter(n: number): TheoryQuestion[];
  /** `key` = nome del file senza .json. */
  extraSets(): { key: string; chapter: number; title: string; count: number }[];
  byExtra(key: string): TheoryQuestion[];
  /** Anche extra; mai domande di coda. */
  byTopic(topic: ExamTopicId): (TheoryQuestion & { chapter: number })[];
  byMonitor(monitorId: string): (TheoryQuestion & { chapter: number })[];
  byExercise(exerciseId: string): (TheoryQuestion & { chapter: number })[];
  get(id: string): (TheoryQuestion & { chapter: number; note: string }) | null;
}

interface LoadedFile {
  key: string;
  chapter: number;
  title: string;
  note: string;
  extra: boolean;
  questions: TheoryQuestion[];
}

function loadFile(file: string, schema: typeof TheoryFileSchema): LoadedFile {
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    throw new Error(`${file}: JSON non leggibile: ${(e as Error).message}`);
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new Error(`${file}: ${z.prettifyError(parsed.error)}`);
  const { chapter, title, note, extra = false, questions } = parsed.data;
  return {
    key: path.basename(file, '.json'),
    chapter, title, note, extra,
    questions: questions.map((q) => ({ ...q, extra })),
  };
}

/** Una cartella che manca dà una banca vuota. */
export function loadTheoryBank(dir: string, subject: SubjectProfile = SUBJECTS.so): TheoryBank {
  const schema = theoryFileSchema(subject);
  const names = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [];
  const files = names.map((n) => loadFile(path.join(dir, n), schema));

  const all = new Map<string, TheoryQuestion & { chapter: number; note: string }>();
  for (const f of files) {
    for (const q of f.questions) {
      if (all.has(q.id)) throw new Error(`${path.join(dir, `${f.key}.json`)}: id duplicato: ${q.id}`);
      all.set(q.id, { ...q, chapter: f.chapter, note: subject.lab && q.sezione.startsWith('lab.') ? subject.lab.note : f.note });
    }
  }

  const plain = files.filter((f) => !f.extra).sort((a, b) => a.chapter - b.chapter);
  const extras = files.filter((f) => f.extra);
  const withChapter = (match: (q: TheoryQuestion) => boolean) =>
    files.flatMap((f) => f.questions.filter(match).map((q) => ({ ...q, chapter: f.chapter })));
  /** Le domande che seguono un monitor o un esercizio non stanno nei quiz. */
  const followsUp = (q: TheoryQuestion): boolean => q.monitor !== undefined || q.exercise !== undefined;
  const byChapter = (n: number) => plain.filter((f) => f.chapter === n).flatMap((f) => f.questions.filter((q) => !followsUp(q)));

  return {
    chapters: () =>
      [...new Map(plain.map((f) => [f.chapter, f.title]))].map(([chapter, title]) => ({ chapter, title, count: byChapter(chapter).length }))
        // un capitolo con le sole domande degli esercizi non ha un quiz
        .filter((c) => c.count > 0 || !plain.some((f) => f.chapter === c.chapter && f.questions.some((q) => q.exercise !== undefined))),
    byChapter,
    extraSets: () => extras.map((f) => ({ key: f.key, chapter: f.chapter, title: f.title, count: f.questions.length })),
    byExtra: (key) => extras.find((f) => f.key === key)?.questions ?? [],
    byTopic: (topic) => withChapter((q) => q.topic === topic && !followsUp(q)),
    byMonitor: (monitorId) => withChapter((q) => q.monitor === monitorId),
    byExercise: (exerciseId) => withChapter((q) => q.exercise === exerciseId),
    get: (id) => all.get(id) ?? null,
  };
}

export const isEmptyBank = (bank: TheoryBank | undefined): boolean => !bank || bank.chapters().length + bank.extraSets().length === 0;

/** Vista per il client: elenco esplicito dei campi, così risposte e spiegazione non possono trapelare. */
export function toQuestionView(q: TheoryQuestion, chapter: number): TheoryQuestionView {
  return {
    id: q.id, chapter, type: q.type, sezione: q.sezione, stem: q.stem, options: q.options,
    multiple: q.correct.length > 1, extra: q.extra,
    ...(q.topic && { topic: q.topic }),
    ...(q.monitor && { monitor: q.monitor }),
    ...(q.exercise && { exercise: q.exercise }),
  };
}

/** Corretta solo se l'insieme degli indici scelti coincide con quello delle risposte giuste. */
export function isCorrect(q: TheoryQuestion, selected: number[]): boolean {
  const chosen = new Set(selected);
  return chosen.size === q.correct.length && q.correct.every((c) => chosen.has(c));
}
