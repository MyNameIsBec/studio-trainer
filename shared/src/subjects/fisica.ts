import type { SubjectProfile } from '../subjects.ts';

const TITLES = [
  'Richiami di Meccanica e Oscillazioni',
  'Elettrostatica - Campo e Potenziale',
  'Gauss, Condensatori e Dielettrici',
  'Corrente Elettrica e Circuiti RC',
  'Magnetismo - Forze e Moto di Cariche',
  'Magnetismo - Sorgenti e Materia',
  'Induzione e Equazioni di Maxwell',
  'Induttanza e Onde Elettromagnetiche',
];

export const fisica: SubjectProfile = {
  id: 'fisica', label: 'Fisica II', prefix: '/fisica', home: '/fisica', numbering: 'capitolo',
  chapters: TITLES.map((title, i) => ({ n: i + 1, title, note: `Fisica II/${String(i + 1).padStart(2, '0')} - ${title}.md` })),
  topics: [],
};
