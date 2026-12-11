import * as XLSX from 'xlsx';
import type { ClassGroup, Student, TrimesterKey } from '../types';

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

function parseTrimesterFromArabicText(text: string): TrimesterKey | null {
  if (text.includes('الفصل الأول') || text.includes('الفصل الاول')) return 't1';
  if (text.includes('الفصل الثاني')) return 't2';
  if (text.includes('الفصل الثالث')) return 't3';
  return null;
}

function guessLevelFromName(name: string): string {
  if (/^1/i.test(name)) return '1ère Année Moyenne';
  if (/^2/i.test(name)) return '2ème Année Moyenne';
  if (/^3/i.test(name)) return '3ème Année Moyenne';
  if (/^4/i.test(name)) return '4ème Année Moyenne';
  return 'Autre';
}

export interface ImportedStudentRow {
  lastName: string;
  firstName: string;
  evalContinue: string;
  devoir: string;
  composition: string;
  observation: string;
}

export interface ImportedSheetClass {
  name: string;
  level: string;
  trimester: TrimesterKey | null;
  students: ImportedStudentRow[];
}

function makeStudentFromRow(
  classId: string,
  idx: number,
  row: ImportedStudentRow,
  trimester: TrimesterKey
): Student {
  const base: Student = {
    id: `${classId}-s-${Date.now().toString(36)}-${idx + 1}`,
    lastName: row.lastName.trim(),
    firstName: row.firstName.trim(),
    t1: { points: 0, evalContinue: '', devoir: '', composition: '', observation: '' },
    t2: { points: 0, evalContinue: '', devoir: '', composition: '', observation: '' },
    t3: { points: 0, evalContinue: '', devoir: '', composition: '', observation: '' },
  };
  base[trimester] = {
    points: 0,
    evalContinue: row.evalContinue,
    devoir: row.devoir,
    composition: row.composition,
    observation: row.observation,
  };
  return base;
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
    let trimester: TrimesterKey | null = null;
    let headerRowIdx = -1;
    let lastNameCol = -1;
    let firstNameCol = -1;
    let evalCol = -1;
    let devoirCol = -1;
    let compCol = -1;
    let obsCol = -1;

    // 1. Scan top rows for official header, class name, trimester & grade columns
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
        const parsedTrim = parseTrimesterFromArabicText(cell);
        if (parsedTrim) {
          trimester = parsedTrim;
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
        if (lower === '01' || cell.includes('تقويم النشاطات') || lower.includes('eval')) {
          evalCol = c;
        }
        if (lower === '04' || cell.includes('الفرض') || lower.includes('devoir')) {
          devoirCol = c;
        }
        if (
          lower === '09' ||
          cell.includes('الإختبار') ||
          cell.includes('الاختبار') ||
          lower.includes('comp')
        ) {
          compCol = c;
        }
        if (
          lower === 'obs' ||
          cell.includes('التقديرات') ||
          lower.includes('observ') ||
          lower.includes('remarque')
        ) {
          obsCol = c;
        }
      }
      if (lastNameCol !== -1) break;
    }

    // Check the row right below `nom/prenom` in case Arabic headers (`اللقب`, `تقويم النشاطات`, `التقديرات`) sit on row+1
    let actualStart = headerRowIdx !== -1 ? headerRowIdx + 1 : 0;
    if (headerRowIdx !== -1 && rows[actualStart]) {
      const subRow = rows[actualStart] ?? [];
      const nextCell = String(subRow[lastNameCol] ?? '').trim();
      if (nextCell === 'اللقب' || nextCell.toLowerCase() === 'nom') {
        for (let c = 0; c < subRow.length; c++) {
          const cell = String(subRow[c] ?? '').trim();
          if (evalCol === -1 && cell.includes('تقويم النشاطات')) evalCol = c;
          if (devoirCol === -1 && cell.includes('الفرض')) devoirCol = c;
          if (compCol === -1 && (cell.includes('الإختبار') || cell.includes('الاختبار'))) compCol = c;
          if (obsCol === -1 && cell.includes('التقديرات')) obsCol = c;
        }
        actualStart++;
      }
    }

    // 2. Extract students + grades/observations
    const students: ImportedStudentRow[] = [];
    if (lastNameCol !== -1) {
      for (let r = actualStart; r < rows.length; r++) {
        const row = rows[r] ?? [];
        const ln = String(row[lastNameCol] ?? '').trim();
        const fn = firstNameCol !== -1 ? String(row[firstNameCol] ?? '').trim() : '';
        if (!ln && !fn) continue;
        students.push({
          lastName: ln,
          firstName: fn,
          evalContinue: evalCol !== -1 ? String(row[evalCol] ?? '').trim() : '',
          devoir: devoirCol !== -1 ? String(row[devoirCol] ?? '').trim() : '',
          composition: compCol !== -1 ? String(row[compCol] ?? '').trim() : '',
          observation: obsCol !== -1 ? String(row[obsCol] ?? '').trim() : '',
        });
      }
    } else {
      for (let r = 0; r < rows.length; r++) {
        const row = (rows[r] ?? []).map((v) => String(v ?? '').trim()).filter(Boolean);
        if (row.length === 0) continue;
        if (row.length === 1) {
          const parts = row[0].split(/\s+/);
          students.push({
            lastName: parts[0] ?? row[0],
            firstName: parts.slice(1).join(' '),
            evalContinue: '',
            devoir: '',
            composition: '',
            observation: '',
          });
        } else {
          students.push({
            lastName: row[0],
            firstName: row[1],
            evalContinue: '',
            devoir: '',
            composition: '',
            observation: '',
          });
        }
      }
    }

    if (students.length > 0) {
      results.push({ name: className, level, trimester, students });
    }
  }

  return results;
}

export function mergeImportedClasses(
  existing: ClassGroup[],
  imported: ImportedSheetClass[],
  fallbackTrimester: TrimesterKey
): {
  nextClasses: ClassGroup[];
  addedCount: number;
  updatedCount: number;
  gradesCount: number;
  lastClassId?: string;
} {
  const nextClasses = [...existing];
  let addedCount = 0;
  let updatedCount = 0;
  let gradesCount = 0;
  let lastClassId: string | undefined;

  for (const item of imported) {
    const targetTrim: TrimesterKey = item.trimester ?? fallbackTrimester;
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
        const prev = byName.get(key) ?? current.students[i];
        const hasImportedGrades = Boolean(
          st.evalContinue || st.devoir || st.composition || st.observation
        );
        if (hasImportedGrades) gradesCount++;

        if (prev && (byName.has(key) || current.students.length === item.students.length)) {
          const prevG = prev[targetTrim];
          return {
            ...prev,
            lastName: st.lastName,
            firstName: st.firstName,
            [targetTrim]: {
              ...prevG,
              evalContinue: st.evalContinue || prevG.evalContinue,
              devoir: st.devoir || prevG.devoir,
              composition: st.composition || prevG.composition,
              observation: st.observation || prevG.observation,
            },
          };
        }
        return makeStudentFromRow(current.id, i, st, targetTrim);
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
        students: item.students.map((st, i) => {
          if (st.evalContinue || st.devoir || st.composition || st.observation) gradesCount++;
          return makeStudentFromRow(newId, i, st, targetTrim);
        }),
      };
      nextClasses.push(newClass);
      addedCount++;
      lastClassId = newId;
    }
  }

  return { nextClasses, addedCount, updatedCount, gradesCount, lastClassId };
}
