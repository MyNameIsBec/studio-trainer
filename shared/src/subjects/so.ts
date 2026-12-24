import { CHAPTERS, LAB_CHAPTER, LAB_NOTE } from '../chapters.ts';
import { EXAM_TOPICS } from '../exam.ts';
import type { SubjectProfile } from '../subjects.ts';

export const so: SubjectProfile = {
  id: 'so', label: 'Sistemi Operativi', prefix: '', home: '/so',
  chapters: CHAPTERS, topics: EXAM_TOPICS, numbering: 'decimale',
  lab: { chapter: LAB_CHAPTER, note: LAB_NOTE },
};
