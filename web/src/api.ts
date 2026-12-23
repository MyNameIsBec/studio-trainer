import type {
  Attempt, ChapterPath, CodeExerciseView, CodeKind, ExerciseSummary, GradeReport, LessonStatus, LessonView, PretestResult, ProgressSummary, SolutionView,
  TheoryAnswerResult, TheoryChaptersView, TheoryQuestionView,
} from '@so/shared';

/** Il messaggio del server, se c'è: spiega cosa fare meglio di un codice. */
async function failure(url: string, r: Response): Promise<Error> {
  const body = (await r.json().catch(() => null)) as { error?: unknown } | null;
  return new Error(typeof body?.error === 'string' ? body.error : `${url}: ${r.status}`);
}

/** Senza risposta il browser dice "Failed to fetch". */
const send = (url: string, init?: RequestInit): Promise<Response> =>
  fetch(url, init).catch(() => { throw new Error('il server non risponde. Controlla che SO Trainer sia avviato e riprova.'); });

export async function getJson<T>(url: string): Promise<T> {
  const r = await send(url);
  if (!r.ok) throw await failure(url, r);
  return (await r.json()) as T;
}

export async function postJson<T>(url: string, body: unknown): Promise<T> {
  const r = await send(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw await failure(url, r);
  return (await r.json()) as T;
}

const ex = (kind: CodeKind, id: string): string => `/api/exercises/${kind}/${encodeURIComponent(id)}`;

const step = (chapter: string | number, sezione: string): string => `/api/study/${encodeURIComponent(chapter)}/${encodeURIComponent(sezione)}`;

export const api = {
  listExercises: (kind: CodeKind) => getJson<ExerciseSummary[]>(`/api/exercises?kind=${kind}`),
  getExercise: (kind: CodeKind, id: string) => getJson<CodeExerciseView>(ex(kind, id)),
  grade: (kind: CodeKind, id: string, source: string) => postJson<GradeReport>(`${ex(kind, id)}/grade`, { source }),
  solution: (kind: CodeKind, id: string) => getJson<SolutionView>(`${ex(kind, id)}/solution`),
  theoryChapters: () => getJson<TheoryChaptersView>('/api/theory/chapters'),
  theoryQuiz: (params: Record<string, string | number>) =>
    getJson<TheoryQuestionView[]>(`/api/theory/quiz?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}`),
  answerTheory: (questionId: string, selected: number[]) => postJson<TheoryAnswerResult>('/api/theory/answer', { questionId, selected }),
  flagQuestion: async (questionId: string, reason: string): Promise<void> => {
    await postJson<unknown>('/api/theory/flag', { questionId, reason });
  },
  studyPaths: () => getJson<ChapterPath[]>('/api/study'),
  lesson: (chapter: string, sezione: string) => getJson<LessonView>(step(chapter, sezione)),
  pretest: (chapter: number, sezione: string, questionId: string, selected: number[]) =>
    postJson<PretestResult>(`${step(chapter, sezione)}/pretest`, { questionId, selected }),
  lessonStatus: (chapter: number, sezione: string, status: LessonStatus) =>
    postJson<{ status: LessonStatus }>(`${step(chapter, sezione)}/status`, { status }),
  progressSummary: () => getJson<ProgressSummary>('/api/progress/summary'),
  postAttempt: async (a: Omit<Attempt, 'at'>): Promise<void> => {
    await postJson<unknown>('/api/attempts', a);
  },
};
