import type { Attempt, CodeExerciseView, CodeKind, ExamMode, ExerciseSummary, GradeReport, SimulationOverview, SimulationReport, SimulationSubmission, SimulationView, SolutionView, SubmittedSimulation, TheoryAnswerResult, TheoryChaptersView, TheoryQuestionView } from '@so/shared';

/** Risposta HTTP di errore; `detail` è il messaggio del server, se c'è. */
export class ApiError extends Error {
  status: number;
  detail: string | null;
  constructor(url: string, status: number, detail: string | null) {
    super(`${url}: ${status}`);
    this.status = status;
    this.detail = detail;
  }
}

async function apiError(url: string, r: Response): Promise<ApiError> {
  const body = (await r.json().catch(() => null)) as { error?: unknown } | null;
  return new ApiError(url, r.status, typeof body?.error === 'string' ? body.error : null);
}

export async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw await apiError(url, r);
  return (await r.json()) as T;
}

export async function postJson<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw await apiError(url, r);
  return (await r.json()) as T;
}


const ex = (kind: CodeKind, id: string): string => `/api/exercises/${kind}/${encodeURIComponent(id)}`;

const sim = (id: string): string => `/api/simulations/${encodeURIComponent(id)}`;

export const api = {
  listExercises: (kind: CodeKind) => getJson<ExerciseSummary[]>(`/api/exercises?kind=${kind}`),
  getExercise: (kind: CodeKind, id: string) => getJson<CodeExerciseView>(ex(kind, id)),
  grade: (kind: CodeKind, id: string, source: string) => postJson<GradeReport>(`${ex(kind, id)}/grade`, { source }),
  solution: (kind: CodeKind, id: string) => getJson<SolutionView>(`${ex(kind, id)}/solution`),
  theoryChapters: () => getJson<TheoryChaptersView>('/api/theory/chapters'),
  theoryQuiz: (params: Record<string, string | number>) =>
    getJson<TheoryQuestionView[]>(`/api/theory/quiz?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}`),
  answerTheory: (questionId: string, selected: number[]) => postJson<TheoryAnswerResult>('/api/theory/answer', { questionId, selected }),
  simulations: () => getJson<SimulationOverview>('/api/simulations'),
  startSimulation: (body: { mode: ExamMode; durationMin: number; withC?: boolean }) => postJson<SimulationView>('/api/simulations', body),
  getSimulation: (id: string) => getJson<SimulationView | SubmittedSimulation>(sim(id)),
  submitSimulation: (id: string, work: SimulationSubmission) => postJson<SimulationReport>(`${sim(id)}/submit`, work),
  abandonSimulation: async (id: string): Promise<void> => {
    const r = await fetch(sim(id), { method: 'DELETE' });
    if (!r.ok) throw await apiError(sim(id), r);
  },
  flagQuestion: async (questionId: string, reason: string): Promise<void> => {
    await postJson<unknown>('/api/theory/flag', { questionId, reason });
  },
  postAttempt: async (a: Omit<Attempt, 'at'>): Promise<void> => {
    await postJson<unknown>('/api/attempts', a);
  },
};
