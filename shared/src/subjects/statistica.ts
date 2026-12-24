import type { SubjectProfile } from '../subjects.ts';

/** In fondo a ogni nota: solo link ad altre note. */
const LINKS = 'Collegamenti';

const chapter = (n: number, title: string, exclude: string[] = []) =>
  ({ n, title, note: `Statistica/${title}.md`, exclude: [...exclude, LINKS] });

export const statistica: SubjectProfile = {
  id: 'statistica', label: 'Statistica', prefix: '/statistica', home: '/statistica', numbering: 'capitolo',
  chapters: [
    chapter(1, 'Statistica Descrittiva con R'),
    chapter(2, 'Probabilità e Teorema di Bayes'),
    // La massima verosimiglianza non è nel programma d'esame di chi usa l'app.
    chapter(3, 'Intervalli di Confidenza e Test di Ipotesi', ['Massima Verosimiglianza (Cenni)']),
    chapter(4, 'Regressione Lineare con R'),
    chapter(5, 'ANOVA con R'),
  ],
  // Gli argomenti dei quattro esercizi d'esame (E1 ne ha due).
  topics: [
    { id: 'descrittiva', label: 'Statistica descrittiva', chapter: 1 },
    { id: 'probabilita', label: 'Probabilità e variabili aleatorie', chapter: 2 },
    { id: 'intervalli-test', label: 'Intervalli di confidenza e test', chapter: 3 },
    { id: 'regressione', label: 'Regressione lineare', chapter: 4 },
    { id: 'anova', label: 'ANOVA a due vie', chapter: 5 },
  ],
};
