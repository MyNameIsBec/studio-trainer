import { LocationProvider, Route, Router } from 'preact-iso';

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
          {SECTIONS.map((s) => (
            <Route key={s.path} path={s.path} component={() => <Placeholder label={s.label} />} />
          ))}
          <Route default component={() => <Placeholder label="SO Trainer" />} />
        </Router>
      </main>
    </LocationProvider>
  );
}
