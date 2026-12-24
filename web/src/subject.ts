/** La materia della pagina: la dà la rotta; senza, è Sistemi Operativi. */
import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { SUBJECTS, type SubjectId, type SubjectProfile } from '@so/shared';
import { subjectApi } from './api.ts';

const Subject = createContext<SubjectProfile>(SUBJECTS.so);

export const SubjectProvider = Subject.Provider;

export const useSubject = (): SubjectProfile => useContext(Subject);

/** Le chiamate al server per la materia della pagina. */
export const useApi = (): ReturnType<typeof subjectApi> => subjectApi(useSubject().id);

/** Chiave della memoria del browser: per Sistemi Operativi resta quella di sempre, le altre materie hanno le loro. */
export const subjectKey = (id: SubjectId, key: string): string => (id === 'so' ? key : `${id}:${key}`);
