import type { Attempt, CodeExerciseView, CodeKind, ExerciseSummary, GradeReport, SolutionView, TheoryAnswerResult, TheoryChaptersView, TheoryQuestionView } from '@so/shared';

export async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return (await r.json()) as T;
}

export async function postJson<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return (await r.json()) as T;
}


const ex = (kind: CodeKind, id: string): string => `/api/exercises/${kind}/${encodeURIComponent(id)}`;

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
  postAttempt: async (a: Omit<Attempt, 'at'>): Promise<void> => {
    await postJson<unknown>('/api/attempts', a);
  },
};
