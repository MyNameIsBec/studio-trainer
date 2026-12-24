/** Banca delle domande di teoria: caricamento e validazione di content/theory/*.json. */
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { EXAM_TOPICS, LAB_CHAPTER, LAB_NOTE, type ExamTopicId, type TheoryQuestionView } from '@so/shared';

const TOPIC_IDS = EXAM_TOPICS.map((t) => t.id) as [ExamTopicId, ...ExamTopicId[]];

const QuestionSchema = z.strictObject({
  id: z.string(),
  type: z.enum(['mcq', 'tf']),
  sezione: z.string(),
  origine: z.enum(['sezione', 'autoverifica', 'simulazione', 'esame']),
  stem: z.string().min(1),
  options: z.array(z.string().min(1)),
  correct: z.array(z.number().int()),
  spiegazione: z.string().min(20),
  topic: z.enum(TOPIC_IDS).optional(),
  monitor: z.string().min(1).optional(),
});

const EXTRA_ID = /^x\d{2}-q\d{3}$/;
/** Le domande extra sono «non nel PDF»: non muovono il capitolo a cui sono appese. */
export const isExtraQuestion = (id: string): boolean => EXTRA_ID.test(id);

export const TheoryFileSchema = z
  .strictObject({
    chapter: z.number().int().min(1).max(13),
    title: z.string().min(1),
    note: z.string().min(1),
    extra: z.boolean().optional(),
    questions: z.array(QuestionSchema),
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
        || (file.chapter === LAB_CHAPTER && /^lab\.\d+$/.test(q.sezione));
      if (!sezioneOk) fail('sezione', `sezione non valida: ${q.sezione}`);

      const topic = EXAM_TOPICS.find((t) => t.id === q.topic);
      if (extra && !topic) fail('topic', 'nell’insieme extra il topic è obbligatorio');
      if (topic && topic.extra !== extra) fail('topic', `${topic.id}: gli argomenti extra stanno solo negli insiemi extra`);
      if (topic && topic.chapter !== file.chapter) fail('topic', `${topic.id} è del capitolo ${topic.chapter}, non ${file.chapter}`);

      if (q.monitor !== undefined && (extra || file.chapter !== 10 || q.type !== 'mcq'))
        fail('monitor', 'le domande di coda sono solo mcq del capitolo 10');
    });
  });

export interface TheoryQuestion extends Omit<TheoryQuestionView, 'chapter' | 'multiple'> {
  origine: 'sezione' | 'autoverifica' | 'simulazione' | 'esame';
  correct: number[];
  spiegazione: string;
}

export interface TheoryBank {
  /** Solo file non extra; `count` esclude le domande di coda dei monitor. */
  chapters(): { chapter: number; title: string; count: number }[];
  /** Esclude extra e domande di coda dei monitor. */
  byChapter(n: number): TheoryQuestion[];
  /** `key` = nome del file senza .json. */
  extraSets(): { key: string; chapter: number; title: string; count: number }[];
  byExtra(key: string): TheoryQuestion[];
  /** Anche extra; mai domande di coda. */
  byTopic(topic: ExamTopicId): (TheoryQuestion & { chapter: number })[];
  byMonitor(monitorId: string): (TheoryQuestion & { chapter: number })[];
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

function loadFile(file: string): LoadedFile {
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    throw new Error(`${file}: JSON non leggibile: ${(e as Error).message}`);
  }
  const parsed = TheoryFileSchema.safeParse(raw);
  if (!parsed.success) throw new Error(`${file}: ${z.prettifyError(parsed.error)}`);
  const { chapter, title, note, extra = false, questions } = parsed.data;
  return {
    key: path.basename(file, '.json'),
    chapter, title, note, extra,
    questions: questions.map((q) => ({ ...q, extra })),
  };
}

export function loadTheoryBank(dir: string): TheoryBank {
  const names = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [];
  const files = names.map((n) => loadFile(path.join(dir, n)));

  const all = new Map<string, TheoryQuestion & { chapter: number; note: string }>();
  for (const f of files) {
    for (const q of f.questions) {
      if (all.has(q.id)) throw new Error(`${path.join(dir, `${f.key}.json`)}: id duplicato: ${q.id}`);
      all.set(q.id, { ...q, chapter: f.chapter, note: q.sezione.startsWith('lab.') ? LAB_NOTE : f.note });
    }
  }

  const plain = files.filter((f) => !f.extra).sort((a, b) => a.chapter - b.chapter);
  const extras = files.filter((f) => f.extra);
  const withChapter = (match: (q: TheoryQuestion) => boolean) =>
    files.flatMap((f) => f.questions.filter(match).map((q) => ({ ...q, chapter: f.chapter })));
  const byChapter = (n: number) => plain.filter((f) => f.chapter === n).flatMap((f) => f.questions.filter((q) => !q.monitor));

  return {
    chapters: () =>
      [...new Map(plain.map((f) => [f.chapter, f.title]))].map(([chapter, title]) => ({ chapter, title, count: byChapter(chapter).length })),
    byChapter,
    extraSets: () => extras.map((f) => ({ key: f.key, chapter: f.chapter, title: f.title, count: f.questions.length })),
    byExtra: (key) => extras.find((f) => f.key === key)?.questions ?? [],
    byTopic: (topic) => withChapter((q) => q.topic === topic && !q.monitor),
    byMonitor: (monitorId) => withChapter((q) => q.monitor === monitorId),
    get: (id) => all.get(id) ?? null,
  };
}

/** Vista per il client: elenco esplicito dei campi, così risposte e spiegazione non possono trapelare. */
export function toQuestionView(q: TheoryQuestion, chapter: number): TheoryQuestionView {
  return {
    id: q.id, chapter, type: q.type, sezione: q.sezione, stem: q.stem, options: q.options,
    multiple: q.correct.length > 1, extra: q.extra,
    ...(q.topic && { topic: q.topic }),
    ...(q.monitor && { monitor: q.monitor }),
  };
}

/** Corretta solo se l'insieme degli indici scelti coincide con quello delle risposte giuste. */
export function isCorrect(q: TheoryQuestion, selected: number[]): boolean {
  const chosen = new Set(selected);
  return chosen.size === q.correct.length && q.correct.every((c) => chosen.has(c));
}
