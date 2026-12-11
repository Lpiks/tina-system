import * as XLSX from 'xlsx';
import type { ClassGroup, Student } from '../types';

function parseClassFromArabicText(text: string): { name: string; level: string } | null {
  const normalized = text.replace(/\s+/g, ' ').trim();
  const match = normalized.match(
    /الفوج التربوي\s*:\s*(أولى|اولى|ثانية|ثالثة|رابعة)\s*متوسط\s*(\d+)/
  );
  if (!match) return null;

  const yearWord = match[1];
  const groupNum = match[2];
  let yearNum = '1';
  let level = '1ère Année Moyenne';

  if (yearWord === 'ثانية') {
    yearNum = '2';
    level = '2ème Année Moyenne';
  } else if (yearWord === 'ثالثة') {
    yearNum = '3';
    level = '3ème Année Moyenne';
  } else if (yearWord === 'رابعة') {
    yearNum = '4';
    level = '4ème Année Moyenne';
  }

  return {
    name: `${yearNum}AM${groupNum}`,
    level,
  };
}

function guessLevelFromName(name: string): string {
  if (/^1/i.test(name)) return '1ère Année Moyenne';
  if (/^2/i.test(name)) return '2ème Année Moyenne';
  if (/^3/i.test(name)) return '3ème Année Moyenne';
  if (/^4/i.test(name)) return '4ème Année Moyenne';
  return 'Autre';
}

function makeEmptyStudent(classId: string, idx: number, lastName: string, firstName: string): Student {
  return {
    id: `${classId}-s-${Date.now().toString(36)}-${idx + 1}`,
    lastName: lastName.trim(),
    firstName: firstName.trim(),
    t1: { points: 0, evalContinue: '', devoir: '', composition: '', observation: '' },
    t2: { points: 0, evalContinue: '', devoir: '', composition: '', observation: '' },
    t3: { points: 0, evalContinue: '', devoir: '', composition: '', observation: '' },
  };
}

export interface ImportedSheetClass {
  name: string;
  level: string;
  students: Array<{ lastName: string; firstName: string }>;
}

export function parseExcelWorkbook(buffer: ArrayBuffer): ImportedSheetClass[] {
  const wb = XLSX.read(buffer, { type: 'array' });
  const results: ImportedSheetClass[] = [];

  for (const sheetName of wb.SheetNames) {
    const sheet = wb.Sheets[sheetName];
    if (!sheet) continue;

    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    if (!rows || rows.length === 0) continue;

    let className = sheetName.trim();
    let level = guessLevelFromName(className);
    let headerRowIdx = -1;
    let lastNameCol = -1;
    let firstNameCol = -1;

    // 1. Scan top rows for official header & class name
    for (let r = 0; r < Math.min(15, rows.length); r++) {
      const row = rows[r] ?? [];
      for (let c = 0; c < row.length; c++) {
        const cell = String(row[c] ?? '').trim();
        if (!cell) continue;

        const parsedArabic = parseClassFromArabicText(cell);
        if (parsedArabic) {
          className = parsedArabic.name;
          level = parsedArabic.level;
        }

        const lower = cell.toLowerCase();
        if (lower === 'nom' || cell === 'اللقب' || lower === 'nom et prénom') {
          lastNameCol = c;
          headerRowIdx = r;
        }
        if (lower === 'prenom' || lower === 'prénom' || cell === 'الاسم') {
          firstNameCol = c;
          headerRowIdx = r;
        }
      }
      if (lastNameCol !== -1) break;
    }

    // 2. Extract students
    const students: Array<{ lastName: string; firstName: string }> = [];
    const startRow = headerRowIdx !== -1 ? headerRowIdx + 1 : 0;

    // Skip Arabic sub-header row right under English header (`nom` / `prenom` followed by `اللقب` / `الاسم`)
    let actualStart = startRow;
    if (headerRowIdx !== -1 && rows[startRow]) {
      const nextCell = String(rows[startRow][lastNameCol] ?? '').trim();
      if (nextCell === 'اللقب' || nextCell.toLowerCase() === 'nom') {
        actualStart = startRow + 1;
      }
    }

    if (lastNameCol !== -1) {
      for (let r = actualStart; r < rows.length; r++) {
        const row = rows[r] ?? [];
        const ln = String(row[lastNameCol] ?? '').trim();
        const fn = firstNameCol !== -1 ? String(row[firstNameCol] ?? '').trim() : '';
        if (!ln && !fn) continue;
        students.push({ lastName: ln, firstName: fn });
      }
    } else {
      // Fallback: generic 1- or 2-column sheet
      for (let r = 0; r < rows.length; r++) {
        const row = (rows[r] ?? []).map((v) => String(v ?? '').trim()).filter(Boolean);
        if (row.length === 0) continue;
        if (row.length === 1) {
          const parts = row[0].split(/\s+/);
          students.push({ lastName: parts[0] ?? row[0], firstName: parts.slice(1).join(' ') });
        } else {
          students.push({ lastName: row[0], firstName: row[1] });
        }
      }
    }

    if (students.length > 0) {
      results.push({ name: className, level, students });
    }
  }

  return results;
}

export function mergeImportedClasses(
  existing: ClassGroup[],
  imported: ImportedSheetClass[]
): { nextClasses: ClassGroup[]; addedCount: number; updatedCount: number; lastClassId?: string } {
  let nextClasses = [...existing];
  let addedCount = 0;
  let updatedCount = 0;
  let lastClassId: string | undefined;

  for (const item of imported) {
    const idx = nextClasses.findIndex(
      (c) => c.name.trim().toLowerCase() === item.name.trim().toLowerCase()
    );

    if (idx !== -1) {
      const current = nextClasses[idx];
      const byName = new Map<string, Student>();
      for (const s of current.students) {
        byName.set(`${s.lastName} ${s.firstName}`.trim().toLowerCase(), s);
      }
      const mergedStudents: Student[] = item.students.map((st, i) => {
        const key = `${st.lastName} ${st.firstName}`.trim().toLowerCase();
        return byName.get(key) ?? makeEmptyStudent(current.id, i, st.lastName, st.firstName);
      });
      nextClasses[idx] = { ...current, students: mergedStudents };
      updatedCount++;
      lastClassId = current.id;
    } else {
      const newId = `cls-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      const newClass: ClassGroup = {
        id: newId,
        name: item.name,
        level: item.level,
        createdAt: new Date().toISOString(),
        students: item.students.map((st, i) =>
          makeEmptyStudent(newId, i, st.lastName, st.firstName)
        ),
      };
      nextClasses.push(newClass);
      addedCount++;
      lastClassId = newId;
    }
  }

  return { nextClasses, addedCount, updatedCount, lastClassId };
}
