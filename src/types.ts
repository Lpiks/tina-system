export type TrimesterKey = 't1' | 't2' | 't3';

export interface TrimesterGrades {
  /** Continuous evaluation (+ / - counter) */
  points: number;
  /** Évaluation continue (/20) */
  evalContinue: string;
  /** Devoir (/20) */
  devoir: string;
  /** Composition (/20) */
  composition: string;
  /** Optional manual override for Moyenne trimestrielle */
  moyenneOverride?: string;
  /** Teacher observation / note for this trimester */
  observation?: string;
}

export interface Student {
  id: string;
  lastName: string;
  firstName: string;
  gender?: 'M' | 'F';
  t1: TrimesterGrades;
  t2: TrimesterGrades;
  t3: TrimesterGrades;
}

export interface ClassGroup {
  id: string;
  name: string;
  level: string;
  createdAt: string;
  students: Student[];
}

export interface SchoolSettings {
  schoolName: string;
  academicYear: string;
  teacherName: string;
  subject: string;
}

export interface AppState {
  version: number;
  settings: SchoolSettings;
  classes: ClassGroup[];
  activeClassId: string;
  activeTrimester: TrimesterKey;
}
