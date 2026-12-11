import { INITIAL_STATE } from '../data/initialClasses';
import type { AppState, Student, TrimesterGrades, TrimesterKey } from '../types';

const STORAGE_KEY = 'les_fiches_gradebook_v1';

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || !Array.isArray(parsed.classes) || parsed.classes.length === 0) {
      return INITIAL_STATE;
    }
    if ((parsed.version ?? 1) < 2) {
      return INITIAL_STATE;
    }

    let classes = parsed.classes;
    if ((parsed.version ?? 1) < 3) {
      const droppedByClass: Record<string, string[]> = {
        '1am2': ['Semmati Badr Eddine'],
        '1am3': ['Timest Yasmine', 'Kellati Assil Douha'],
      };
      classes = classes.map((c) => {
        const dropped = droppedByClass[c.id];
        let students = c.students;
        if (dropped) {
          students = students.filter(
            (s) => !dropped.includes(`${s.lastName} ${s.firstName}`.trim())
          );
        }
        if (c.id === '2am3') {
          students = students.map((s) =>
            s.lastName === 'Gueili' && s.firstName === 'Mohamed'
              ? { ...s, lastName: 'Kebli' }
              : s
          );
        }
        return { ...c, students };
      });
      const class3am1 = INITIAL_STATE.classes.find((c) => c.id === '3am1');
      if (class3am1 && !classes.some((c) => c.id === '3am1')) {
        classes = [...classes, class3am1];
      }
    }

    return {
      version: INITIAL_STATE.version,
      settings: {
        ...INITIAL_STATE.settings,
        ...(parsed.settings ?? {}),
        teacherName: parsed.settings?.teacherName || INITIAL_STATE.settings.teacherName,
        subject: parsed.settings?.subject || INITIAL_STATE.settings.subject,
      },
      classes,
      activeClassId:
        classes.some((c) => c.id === parsed.activeClassId)
          ? (parsed.activeClassId as string)
          : classes[0].id,
      activeTrimester:
        parsed.activeTrimester === 't1' ||
        parsed.activeTrimester === 't2' ||
        parsed.activeTrimester === 't3'
          ? parsed.activeTrimester
          : 't1',
    };
  } catch {
    return INITIAL_STATE;
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota exceeded or private mode; silently ignore
  }
}

/**
 * Parses a numeric grade string (accepting both "." and ",").
 * Returns null if empty or invalid.
 */
export function parseGrade(val: string): number | null {
  const trimmed = val.trim().replace(',', '.');
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return null;
  return Math.max(0, Math.min(20, num));
}

/**
 * Computes Moyenne trimestrielle:
 * - If moyenneOverride is set, returns it.
 * - If Eval, Devoir, and Composition are all filled:
 *   ((Eval + Devoir) / 2 + Composition * 2) / 3  (standard CEM formula)
 * - Otherwise returns '' until all 3 are entered.
 */
export function computeMoyenne(g: TrimesterGrades): string {
  if (g.moyenneOverride && g.moyenneOverride.trim() !== '') {
    return g.moyenneOverride.trim();
  }
  const ev = parseGrade(g.evalContinue);
  const dev = parseGrade(g.devoir);
  const comp = parseGrade(g.composition);
  if (ev === null || dev === null || comp === null) return '';
  const moy = ((ev + dev) / 2 + comp * 2) / 3;
  return moy.toFixed(2).replace('.', ',');
}

export function suggestObservation(moyStr: string): string {
  const moy = parseGrade(moyStr);
  if (moy === null) return '';
  if (moy >= 16) return 'Très bien';
  if (moy >= 14) return 'Bien';
  if (moy >= 12) return 'Assez bien';
  if (moy >= 10) return 'Passable';
  return 'À encourager';
}

export function formatPoints(points: number): string {
  if (points > 0) return `+${points}`;
  return String(points);
}

export function getTrimesterLabel(key: TrimesterKey): string {
  if (key === 't1') return 'Premier trimestre';
  if (key === 't2') return 'Deuxième trimestre';
  return 'Dernier trimestre';
}

export function sortStudentsArabic(students: Student[]): Student[] {
  return [...students].sort((a, b) => {
    const ln = a.lastName.localeCompare(b.lastName, 'ar');
    if (ln !== 0) return ln;
    return a.firstName.localeCompare(b.firstName, 'ar');
  });
}

export function downloadBackupJson(state: AppState): void {
  const payload = JSON.stringify(state, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `les-fiches-backup-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
