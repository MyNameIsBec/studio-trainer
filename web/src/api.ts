import type {
  Attempt, ChapterPath, CodeExerciseView, CodeKind, ExamMode, ExerciseSummary, GradeReport, LessonStatus, LessonView, PretestResult,
  ProgressSummary, SimulationOverview, SimulationReport, SimulationReview, SimulationSubmission, SimulationView, SolutionView, StudyPlan, StudySettings,
  SubmittedSimulation,
  Hint, Promemoria, PromemoriaKey,
  TheoryAnswerResult, TheoryChaptersView, TheoryQuestionView,
} from '@so/shared';

/** Risposta HTTP di errore; il messaggio è quello del server (`detail`), se c'è: spiega cosa fare meglio di un codice. */
export class ApiError extends Error {
  status: number;
  detail: string | null;
  constructor(url: string, status: number, detail: string | null) {
    super(detail ?? `${url}: ${status}`);
    this.status = status;
    this.detail = detail;
  }
}

async function apiError(url: string, r: Response): Promise<ApiError> {
  const body = (await r.json().catch(() => null)) as { error?: unknown } | null;
  return new ApiError(url, r.status, typeof body?.error === 'string' ? body.error : null);
}

/** Senza risposta il browser dice "Failed to fetch". */
const send = (url: string, init?: RequestInit): Promise<Response> =>
  fetch(url, init).catch(() => { throw new Error('il server non risponde. Controlla che SO Trainer sia avviato e riprova.'); });

export async function getJson<T>(url: string): Promise<T> {
  const r = await send(url);
  if (!r.ok) throw await apiError(url, r);
  return (await r.json()) as T;
}

export const postJson = <T>(url: string, body: unknown): Promise<T> => sendJson<T>('POST', url, body);

async function sendJson<T>(method: 'POST' | 'PUT', url: string, body: unknown): Promise<T> {
  const r = await send(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw await apiError(url, r);
  return (await r.json()) as T;
}

const ex = (kind: CodeKind, id: string): string => `/api/exercises/${kind}/${encodeURIComponent(id)}`;

const step = (chapter: string | number, sezione: string): string => `/api/study/${encodeURIComponent(chapter)}/${encodeURIComponent(sezione)}`;
const sim = (id: string): string => `/api/simulations/${encodeURIComponent(id)}`;

export const api = {
  listExercises: (kind: CodeKind) => getJson<ExerciseSummary[]>(`/api/exercises?kind=${kind}`),
  getExercise: (kind: CodeKind, id: string) => getJson<CodeExerciseView>(ex(kind, id)),
  grade: (kind: CodeKind, id: string, source: string) => postJson<GradeReport>(`${ex(kind, id)}/grade`, { source }),
  /** `fromReport`: la si riguarda nel report di una prova, non conta come aiuto. */
  solution: (kind: CodeKind, id: string, fromReport = false) => getJson<SolutionView>(`${ex(kind, id)}/solution${fromReport ? '?da=report' : ''}`),
  hint: (kind: CodeKind, id: string, n: number) => getJson<Hint>(`${ex(kind, id)}/hints/${n}`),
  promemoria: (key: PromemoriaKey) => getJson<Promemoria>(`/api/promemoria/${key}`),
  theoryChapters: () => getJson<TheoryChaptersView>('/api/theory/chapters'),
  theoryQuiz: (params: Record<string, string | number>) =>
    getJson<TheoryQuestionView[]>(`/api/theory/quiz?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}`),
  answerTheory: (questionId: string, selected: number[]) => postJson<TheoryAnswerResult>('/api/theory/answer', { questionId, selected }),
  simulations: () => getJson<SimulationOverview>('/api/simulations'),
  startSimulation: (body: { mode: ExamMode; durationMin: number; withC?: boolean; withScheduling?: boolean } | { pastExam: string }) =>
    postJson<SimulationView>('/api/simulations', body),
  getSimulation: (id: string) => getJson<SimulationView | SubmittedSimulation>(sim(id)),
  review: (id: string) => getJson<SimulationReview>(`${sim(id)}/review`),
  submitSimulation: (id: string, work: SimulationSubmission) => postJson<SimulationReport>(`${sim(id)}/submit`, work),
  abandonSimulation: async (id: string): Promise<void> => {
    const r = await send(sim(id), { method: 'DELETE' });
    if (!r.ok) throw await apiError(sim(id), r);
  },
  flagQuestion: async (questionId: string, reason: string): Promise<void> => {
    await postJson<unknown>('/api/theory/flag', { questionId, reason });
  },
  studyPaths: () => getJson<ChapterPath[]>('/api/study'),
  lesson: (chapter: string, sezione: string) => getJson<LessonView>(step(chapter, sezione)),
  pretest: (chapter: number, sezione: string, questionId: string, selected: number[]) =>
    postJson<PretestResult>(`${step(chapter, sezione)}/pretest`, { questionId, selected }),
  lessonStatus: (chapter: number, sezione: string, status: LessonStatus) =>
    postJson<{ status: LessonStatus }>(`${step(chapter, sezione)}/status`, { status }),
  plan: () => getJson<StudyPlan>('/api/plan'),
  saveSettings: (s: StudySettings) => sendJson<StudySettings>('PUT', '/api/settings', s),
  progressSummary: () => getJson<ProgressSummary>('/api/progress/summary'),
  postAttempt: async (a: Omit<Attempt, 'at'>): Promise<void> => {
    await postJson<unknown>('/api/attempts', a);
  },
};
