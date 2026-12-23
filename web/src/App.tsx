import { LocationProvider, Route, Router } from 'preact-iso';
import type { CodeKind } from '@so/shared';
import { CodeExercisePage } from './pages/CodeExercisePage.tsx';
import { ExerciseList } from './pages/ExerciseList.tsx';
import { isModule } from './pages/numeric/instance.ts';
import { NumericIndex, NumericPage } from './pages/numeric/NumericPage.tsx';
import { TheoryPage } from './pages/TheoryPage.tsx';

const SECTIONS = [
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
            <Route key={`${r.path}/:id`} path={`${r.path}/:id`} component={(p: { id: string }) => <CodeExercisePage kind={r.kind} id={p.id} />} />,
          ])}
          <Route path="/numerici" component={() => <NumericIndex />} />
          <Route path="/numerici/:modulo" component={(p: { modulo: string }) => isModule(p.modulo)
            ? <NumericPage key={p.modulo} module={p.modulo} />
            : <p>Modulo inesistente. <a href="/numerici">Torna agli esercizi numerici</a></p>} />
          <Route path="/teoria" component={() => <TheoryPage />} />
          <Route path="/teoria/capitolo/:chapter" component={(p: { chapter: string }) => <TheoryPage chapter={p.chapter} />} />
          <Route path="/teoria/extra/:set" component={(p: { set: string }) => <TheoryPage set={p.set} />} />
          {SECTIONS.filter((s) => s.path !== '/teoria' && s.path !== '/numerici' && !CODE_ROUTES.some((r) => r.path === s.path)).map((s) => (
            <Route key={s.path} path={s.path} component={() => <Placeholder label={s.label} />} />
          ))}
          <Route default component={() => <Placeholder label="SO Trainer" />} />
        </Router>
      </main>
    </LocationProvider>
  );
}
