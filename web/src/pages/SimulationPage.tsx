import { ExamPage } from './simulation/ExamPage.tsx';
import { StartPage } from './simulation/StartPage.tsx';

/** `/simulazione` (avvio) e `/simulazione/:id` (prova in corso o report). */
export function SimulationPage({ id }: { id?: string }) {
  return id === undefined ? <StartPage /> : <ExamPage key={id} id={id} />;
}
