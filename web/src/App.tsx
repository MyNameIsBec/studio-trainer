import { LocationProvider, Route, Router } from 'preact-iso';
import type { CodeKind } from '@so/shared';
import { CodeExercisePage } from './pages/CodeExercisePage.tsx';
import { TodayPlan } from './components/TodayPlan.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { ExerciseList } from './pages/ExerciseList.tsx';
import { LessonPage } from './pages/LessonPage.tsx';
import { StudyIndexPage } from './pages/StudyIndexPage.tsx';
import { isModule } from './pages/numeric/instance.ts';
import { NumericIndex, NumericPage } from './pages/numeric/NumericPage.tsx';
import { ReviewPage } from './pages/ReviewPage.tsx';
import { SimulationPage } from './pages/SimulationPage.tsx';
import { TheoryPage } from './pages/TheoryPage.tsx';

const SECTIONS = [
  { path: '/studia', label: 'Studia' },
  { path: '/teoria', label: 'Teoria' },
  { path: '/script', label: 'Script' },
  { path: '/c', label: 'C / Thread' },
  { path: '/monitor', label: 'Monitor' },
  { path: '/simulazione', label: 'Simulazione' },
  { path: '/numerici', label: 'Numerici' },
  { path: '/dashboard', label: 'Dashboard' },
];

function Placeholder({ label }: { label: string }) {
  return <h1>{label}</h1>;
}

function Home() {
  return (
    <>
      <h1>SO Trainer</h1>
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

const CODE_ROUTES: { path: string; kind: CodeKind }[] = [
  { path: '/script', kind: 'script' },
  { path: '/c', kind: 'program' },
  { path: '/monitor', kind: 'monitor' },
];

export function App() {
  return (
    <LocationProvider>
      <header>
        <a class="brand" href="/">SO Trainer</a>
        <nav>
          {SECTIONS.map((s) => (
            <a key={s.path} href={s.path}>{s.label}</a>
          ))}
        </nav>
      </header>
      <main>
        <Router>
          {CODE_ROUTES.map((r) => [
            <Route key={r.path} path={r.path} component={() => <ExerciseList kind={r.kind} />} />,
            <Route key={`${r.path}/:id`} path={`${r.path}/:id`} component={(p: { id: string; query: Record<string, string> }) => <CodeExercisePage kind={r.kind} id={p.id} step={p.query.tappa} />} />,
          ])}
          <Route path="/numerici" component={() => <NumericIndex />} />
          <Route path="/numerici/:modulo" component={(p: { modulo: string }) => isModule(p.modulo)
            ? <NumericPage key={p.modulo} module={p.modulo} />
            : <p>Modulo inesistente. <a href="/numerici">Torna agli esercizi numerici</a></p>} />
          <Route path="/dashboard" component={() => <DashboardPage />} />
          <Route path="/studia" component={() => <StudyIndexPage />} />
          <Route path="/studia/:chapter" component={(p: { chapter: string }) => <StudyIndexPage key={p.chapter} chapter={p.chapter} />} />
          <Route
            path="/studia/:chapter/:sezione"
            component={(p: { chapter: string; sezione: string; query: Record<string, string> }) =>
              <LessonPage chapter={p.chapter} sezione={p.sezione} passo={p.query.passo} />}
          />
          <Route path="/teoria" component={() => <TheoryPage />} />
          <Route path="/teoria/capitolo/:chapter" component={(p: { chapter: string; query: Record<string, string> }) => <TheoryPage chapter={p.chapter} ripasso={p.query.ripasso === '1'} nuove={p.query.nuove === '1'} n={p.query.n} />} />
          <Route path="/teoria/extra/:set" component={(p: { set: string; query: Record<string, string> }) => <TheoryPage set={p.set} ripasso={p.query.ripasso === '1'} nuove={p.query.nuove === '1'} n={p.query.n} />} />
          <Route path="/simulazione" component={() => <SimulationPage />} />
          <Route path="/simulazione/:id" component={(p: { id: string }) => <SimulationPage id={p.id} />} />
          <Route path="/ripasso/:id" component={(p: { id: string }) => <ReviewPage key={p.id} id={p.id} />} />
          {SECTIONS.filter((s) => s.path !== '/studia' && s.path !== '/teoria' && s.path !== '/numerici' && s.path !== '/simulazione' && s.path !== '/dashboard' && !CODE_ROUTES.some((r) => r.path === s.path)).map((s) => (
            <Route key={s.path} path={s.path} component={() => <Placeholder label={s.label} />} />
          ))}
          <Route path="/" component={Home} />
          <Route default component={() => <Placeholder label="Pagina non trovata" />} />
        </Router>
      </main>
    </LocationProvider>
  );
}
