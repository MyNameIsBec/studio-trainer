import type { FunctionComponent } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { LocationProvider, Route, Router, useLocation } from 'preact-iso';
import { SUBJECTS, subjectOfPath, type CodeKind, type SubjectId, type SubjectOverview, type SubjectProfile } from '@so/shared';
import { listSubjects } from './api.ts';
import { CalcIndex } from './pages/calc/CalcIndex.tsx';
import { CalcPage } from './pages/calc/CalcPage.tsx';
import { CodeExercisePage } from './pages/CodeExercisePage.tsx';
import { OralExamPage } from './pages/oral/OralExam.tsx';
import { OralIndex } from './pages/oral/OralIndex.tsx';
import { OralQuestionPage } from './pages/oral/OralQuestionPage.tsx';
import { TodayPlan } from './components/TodayPlan.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { ExerciseList } from './pages/ExerciseList.tsx';
import { LessonPage } from './pages/LessonPage.tsx';
import { StudyIndexPage } from './pages/StudyIndexPage.tsx';
import { ExamPage } from './pages/exam/ExamPage.tsx';
import { StartPage as ExamStartPage } from './pages/exam/StartPage.tsx';
import { isModule } from './pages/numeric/instance.ts';
import { NotePage } from './pages/NotePage.tsx';
import { NumericIndex, NumericPage } from './pages/numeric/NumericPage.tsx';
import { ReviewPage } from './pages/ReviewPage.tsx';
import { SimulationPage } from './pages/SimulationPage.tsx';
import { SubjectHome, SubjectsHome, Unavailable } from './pages/SubjectsHome.tsx';
import { TheoryPage } from './pages/TheoryPage.tsx';
import { openNotes } from './open-note.ts';
import { SubjectProvider, useSubject } from './subject.ts';

/** Il menu di ogni materia, con gli indirizzi senza prefisso: solo ciò che la materia ha davvero. */
const COMMON = { studia: { path: '/studia', label: 'Studia' }, teoria: { path: '/teoria', label: 'Teoria' }, dashboard: { path: '/dashboard', label: 'Dashboard' } };
const MENU: Record<SubjectId, { path: string; label: string }[]> = {
  so: [
    COMMON.studia, COMMON.teoria,
    { path: '/script', label: 'Script' },
    { path: '/c', label: 'C / Thread' },
    { path: '/monitor', label: 'Monitor' },
    { path: '/simulazione', label: 'Simulazione' },
    { path: '/numerici', label: 'Numerici' },
    COMMON.dashboard,
  ],
  statistica: [COMMON.studia, COMMON.teoria, { path: '/r', label: 'R' }, { path: '/prove', label: 'Prove' }, COMMON.dashboard],
  fisica: [COMMON.studia, COMMON.teoria, COMMON.dashboard],
};
/** Voci in più, prima della Dashboard, per le materie che hanno esercizi di calcolo o domande d'orale: lo dice il server. */
const EXTRA = [{ has: 'calc', path: '/calcolo', label: 'Esercizi' }, { has: 'oral', path: '/orale', label: 'Orale' }] as const;

function SoHome() {
  return (
    <>
      <h1>Sistemi Operativi</h1>
      <p class="hint">I progressi dell’app Sistemi Operativi stanno in quell’altra app: qui non si vedono.</p>
      <TodayPlan />
      <h2>Studia</h2>
      <p>Studia le note una tappa alla volta: domanda, testo, verifica, esercizio.</p>
      <p><a href="/studia">Studia: vai al percorso</a></p>
      <h2>Allenati</h2>
      <ul>
        <li><a href="/teoria">Quiz di teoria per capitolo</a></li>
        <li><a href="/script">Script bash, grep e awk</a></li>
        <li><a href="/c">Processi e thread in C e Java</a></li>
        <li><a href="/monitor">Monitor in Java</a></li>
      </ul>
    </>
  );
}

/** Ciò che le rotte passano alle pagine: i pezzi dell'indirizzo e i parametri dopo il punto interrogativo. */
interface RouteProps { query: Record<string, string>; chapter?: string; sezione?: string; set?: string; id?: string; modulo?: string }
interface Page { path: string; component: FunctionComponent<RouteProps> }

const quizOptions = ({ query }: RouteProps) => ({ ripasso: query.ripasso === '1', nuove: query.nuove === '1', n: query.n });

/** Le pagine che ogni materia ha, sotto il suo prefisso. */
const COMMON_PAGES: Page[] = [
  { path: '/nota', component: (p) => <NotePage file={p.query.file ?? ''} /> },
  { path: '/dashboard', component: () => <DashboardPage /> },
  { path: '/studia', component: () => <StudyIndexPage /> },
  { path: '/studia/:chapter', component: (p) => <StudyIndexPage key={p.chapter} chapter={p.chapter} /> },
  { path: '/studia/:chapter/:sezione', component: (p) => <LessonPage chapter={p.chapter!} sezione={p.sezione!} passo={p.query.passo} /> },
  { path: '/teoria', component: () => <TheoryPage /> },
  { path: '/teoria/capitolo/:chapter', component: (p) => <TheoryPage chapter={p.chapter} {...quizOptions(p)} /> },
  { path: '/teoria/extra/:set', component: (p) => <TheoryPage set={p.set} {...quizOptions(p)} /> },
];

const codePages = (path: string, kind: CodeKind): Page[] => [
  { path, component: () => <ExerciseList kind={kind} /> },
  { path: `${path}/:id`, component: (p) => <CodeExercisePage kind={kind} id={p.id!} step={p.query.tappa} /> },
];

function CalcIndexRoute() {
  const { prefix, chapters } = useSubject();
  return <CalcIndex prefix={prefix} chapterTitle={(n) => chapters[n - 1]?.title ?? ''} />;
}

function CalcRoute({ id, step }: { id: string; step?: string }) {
  return <CalcPage prefix={useSubject().prefix} id={id} step={step} />;
}

const CALC_PAGES: Page[] = [
  { path: '/calcolo', component: () => <CalcIndexRoute /> },
  { path: '/calcolo/:id', component: (p) => <CalcRoute id={p.id!} step={p.query.tappa} /> },
];

const ORAL_PAGES: Page[] = [
  { path: '/orale', component: () => <OralIndex /> },
  { path: '/orale/prova', component: () => <OralExamPage /> }, // prima di `:id`, che la prenderebbe
  { path: '/orale/:id', component: (p) => <OralQuestionPage id={p.id!} chapter={p.query.capitolo} step={p.query.tappa} /> },
];

const EXAM_PAGES: Page[] = [
  { path: '/prove', component: () => <ExamStartPage /> },
  { path: '/prove/:id', component: (p) => <ExamPage key={p.id} id={p.id!} /> },
];

const PAGES: Record<SubjectId, Page[]> = {
  so: [
    { path: '/so', component: () => <SoHome /> },
    ...COMMON_PAGES,
    ...codePages('/script', 'script'), ...codePages('/c', 'program'), ...codePages('/monitor', 'monitor'),
    { path: '/numerici', component: () => <NumericIndex /> },
    {
      path: '/numerici/:modulo',
      component: ({ modulo }) => (isModule(modulo!)
        ? <NumericPage key={modulo} module={modulo} />
        : <p>Modulo inesistente. <a href="/numerici">Torna agli esercizi numerici</a></p>),
    },
    { path: '/simulazione', component: () => <SimulationPage /> },
    { path: '/simulazione/:id', component: (p) => <SimulationPage id={p.id} /> },
    { path: '/ripasso/:id', component: (p) => <ReviewPage key={p.id} id={p.id!} /> },
  ],
  statistica: [{ path: '', component: () => <SubjectHome /> }, ...COMMON_PAGES, ...codePages('/r', 'r'), ...EXAM_PAGES, ...CALC_PAGES],
  fisica: [{ path: '', component: () => <SubjectHome /> }, ...COMMON_PAGES, ...CALC_PAGES, ...ORAL_PAGES],
};

/** La pagina dentro la sua materia. Ogni materia ha un componente proprio: passando dall'una all'altra la pagina riparte da capo. */
const inSubject = (subject: SubjectProfile, { component: Content }: Page): FunctionComponent<RouteProps> =>
  (props) => <SubjectProvider value={subject}><Content {...props} /></SubjectProvider>;

// Fuori dai componenti: create a ogni disegno, le pagine si rimonterebbero a ogni navigazione.
const ROUTES = Object.values(SUBJECTS).flatMap((subject) =>
  PAGES[subject.id].map((page) => ({ path: `${subject.prefix}${page.path}`, component: inSubject(subject, page) })));

/** Che cosa dice il server della materia. Si chiede al primo passaggio in una materia che può avere pagine in più, o essere guasta. */
function useOverview(current: SubjectId | undefined, path: string): SubjectOverview | undefined {
  const [found, setFound] = useState<SubjectOverview[] | null>(null);
  const mine = found?.find((s) => s.id === current);
  useEffect(() => {
    // Se era guasta si richiede: l'app può essere stata riavviata con l'archivio a posto.
    if ((found && mine?.unavailable === undefined) || current === undefined || current === 'so') return;
    // Se non arriva, il menu resta senza la voce e si riprova al cambio di pagina.
    listSubjects().then(setFound).catch(() => {});
  }, [path]);
  return mine;
}

function Header({ subject, overview }: { subject: SubjectProfile | null; overview: SubjectOverview | undefined }) {
  const extras = EXTRA.filter((e) => overview?.[e.has]);
  const menu = subject && MENU[subject.id].flatMap((s) => (s === COMMON.dashboard ? [...extras, s] : [s]));
  return (
    <header>
      <a class="brand" href="/">Studio Trainer</a>
      {subject && <a class="subject" href={subject.home}>{subject.label}</a>}
      {subject && (
        <nav>
          {menu!.map((s) => <a key={s.path} href={`${subject.prefix}${s.path}`}>{s.label}</a>)}
        </nav>
      )}
    </header>
  );
}

function Shell() {
  const { path, route } = useLocation();
  useEffect(() => {
    const open = openNotes(route, (url) => { window.location.href = url; });
    document.addEventListener('click', open);
    return () => document.removeEventListener('click', open);
  }, []);
  const subject = path === '/' ? null : subjectOfPath(path);
  const overview = useOverview(subject?.id, path);
  return (
    <>
      <Header subject={subject} overview={overview} />
      <main>
        {/* Con i progressi illeggibili nessuna pagina della materia può funzionare: una frase sola al posto di tutte. */}
        {subject && overview?.unavailable !== undefined ? <><h1>{subject.label}</h1><Unavailable reason={overview.unavailable} /></> : (
          <Router>
            {ROUTES.map((r) => <Route key={r.path} path={r.path} component={r.component} />)}
            <Route path="/" component={SubjectsHome} />
            <Route default component={() => <h1>Pagina non trovata</h1>} />
          </Router>
        )}
      </main>
    </>
  );
}

export function App() {
  return <LocationProvider><Shell /></LocationProvider>;
}
