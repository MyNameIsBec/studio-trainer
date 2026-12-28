import type {
  Attempt, BundledNote, ChapterPath, CodeExerciseView, CodeKind, ExamMode, ExerciseSummary, GradeReport, LessonStatus, LessonView, PretestResult,
  ProgressSummary, SimulationOverview, SimulationReport, SimulationReview, SimulationSubmission, SimulationView, SolutionView, StudyPlan, StudySettings,
  SubmittedSimulation,
  Hint, Promemoria, PromemoriaKey, RRunView, SubjectId, SubjectOverview,
  TheoryAnswerResult, TheoryChaptersView, TheoryQuestionView, TodayExamChange, TodaySettingsChange, TodayView,
} from '@so/shared';
import { apiPrefix, SUBJECTS } from '@so/shared';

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
  fetch(url, init).catch(() => { throw new Error('il server non risponde. Controlla che Studio Trainer sia avviato e riprova.'); });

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

/** Le stesse chiamate per ogni materia: cambia solo l'inizio dell'indirizzo (`base`). */
function createApi(base: string) {
  const ex = (kind: CodeKind, id: string): string => `${base}/exercises/${kind}/${encodeURIComponent(id)}`;
  const step = (chapter: string | number, sezione: string): string => `${base}/study/${encodeURIComponent(chapter)}/${encodeURIComponent(sezione)}`;
  const sim = (id: string): string => `${base}/simulations/${encodeURIComponent(id)}`;

  return {
    listExercises: (kind: CodeKind) => getJson<ExerciseSummary[]>(`${base}/exercises?kind=${kind}`),
    getExercise: (kind: CodeKind, id: string) => getJson<CodeExerciseView>(ex(kind, id)),
    grade: (kind: CodeKind, id: string, source: string) => postJson<GradeReport>(`${ex(kind, id)}/grade`, { source }),
    /** «Esegui» di un esercizio R: non corregge e non registra tentativi. */
    /** `before`: con una selezione, tutto ciò che la precede nel file (R lo esegue in silenzio). */
    runR: (id: string, body: { source: string; line?: number } | { before: string; code: string; after: string }) => postJson<RRunView>(`${ex('r', id)}/run`, body),
    solution: (kind: CodeKind, id: string) => getJson<SolutionView>(`${ex(kind, id)}/solution`),
    hint: (kind: CodeKind, id: string, n: number) => getJson<Hint>(`${ex(kind, id)}/hints/${n}`),
    promemoria: (key: PromemoriaKey) => getJson<Promemoria>(`${base}/promemoria/${key}`),
    theoryChapters: () => getJson<TheoryChaptersView>(`${base}/theory/chapters`),
    theoryQuiz: (params: Record<string, string | number>) =>
      getJson<TheoryQuestionView[]>(`${base}/theory/quiz?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}`),
    answerTheory: (questionId: string, selected: number[]) => postJson<TheoryAnswerResult>(`${base}/theory/answer`, { questionId, selected }),
    simulations: () => getJson<SimulationOverview>(`${base}/simulations`),
    startSimulation: (body: { mode: ExamMode; durationMin: number; withC?: boolean; withScheduling?: boolean } | { pastExam: string }) =>
      postJson<SimulationView>(`${base}/simulations`, body),
    getSimulation: (id: string) => getJson<SimulationView | SubmittedSimulation>(sim(id)),
    review: (id: string) => getJson<SimulationReview>(`${sim(id)}/review`),
    submitSimulation: (id: string, work: SimulationSubmission) => postJson<SimulationReport>(`${sim(id)}/submit`, work),
    abandonSimulation: async (id: string): Promise<void> => {
      const r = await send(sim(id), { method: 'DELETE' });
      if (!r.ok) throw await apiError(sim(id), r);
    },
    flagQuestion: async (questionId: string, reason: string): Promise<void> => {
      await postJson<unknown>(`${base}/theory/flag`, { questionId, reason });
    },
    studyPaths: () => getJson<ChapterPath[]>(`${base}/study`),
    lesson: (chapter: string, sezione: string) => getJson<LessonView>(step(chapter, sezione)),
    pretest: (chapter: number, sezione: string, questionId: string, selected: number[]) =>
      postJson<PretestResult>(`${step(chapter, sezione)}/pretest`, { questionId, selected }),
    lessonStatus: (chapter: number, sezione: string, status: LessonStatus) =>
      postJson<{ status: LessonStatus }>(`${step(chapter, sezione)}/status`, { status }),
    plan: () => getJson<StudyPlan>(`${base}/plan`),
    saveSettings: (s: StudySettings) => sendJson<StudySettings>('PUT', `${base}/settings`, s),
    progressSummary: () => getJson<ProgressSummary>(`${base}/progress/summary`),
    postAttempt: async (a: Omit<Attempt, 'at'>): Promise<void> => {
      await postJson<unknown>(`${base}/attempts`, a);
    },
  };
}

/** Sistemi Operativi. */
export const api = createApi(apiPrefix(SUBJECTS.so));

// Create una volta sola: una pagina che si ridisegna ritrova le stesse funzioni.
const APIS: Record<SubjectId, typeof api> = {
  so: api, statistica: createApi(apiPrefix(SUBJECTS.statistica)), fisica: createApi(apiPrefix(SUBJECTS.fisica)),
};
export const subjectApi = (id: SubjectId): typeof api => APIS[id];

/** Tutte le materie, per la pagina iniziale. */
/** `file`: il percorso o il nome della nota, come nei collegamenti a Obsidian. */
export const readNote = (file: string): Promise<BundledNote> => getJson<BundledNote>(`/api/note?file=${encodeURIComponent(file)}`);
export const listSubjects = (): Promise<SubjectOverview[]> => getJson<SubjectOverview[]>('/api/subjects');

/** «Oggi» di Statistica e Fisica II insieme. */
export const getToday = (): Promise<TodayView> => getJson<TodayView>('/api/today');
export const saveToday = (change: TodaySettingsChange): Promise<unknown> => sendJson('PUT', '/api/today/settings', change);
export const chooseExam = (change: TodayExamChange): Promise<unknown> => sendJson('PUT', '/api/today/exam', change);
