import React from 'react';
import type { ClassGroup, SchoolSettings, TrimesterKey } from '../types';
import { formatPoints } from '../utils/gradebook';

export const PrintSheet: React.FC<{
  classGroup: ClassGroup;
  settings: SchoolSettings;
  activeTrimester: TrimesterKey;
}> = ({ classGroup, settings }) => {
  const minRows = 45;
  const totalRows = Math.max(minRows, classGroup.students.length);

  return (
    <section className="print-sheet" aria-label="Fiche imprimable A4">
      <header className="print-header">
        <div className="print-header-left">
          <div className="print-class-pill">
            Classe : <strong>{classGroup.name}</strong>
          </div>
          {settings.schoolName && <div className="print-school">{settings.schoolName}</div>}
        </div>
        <div className="print-header-center">
          <div className="print-doc-title">Fiche de Suivi &amp; d’Évaluation</div>
          <div className="print-doc-sub">
            {classGroup.level} · {classGroup.students.length} élèves
          </div>
        </div>
        <div className="print-header-right">
          {settings.academicYear && (
            <div className="print-meta">Année scolaire : <strong>{settings.academicYear}</strong></div>
          )}
          {(settings.teacherName || settings.subject) && (
            <div className="print-meta">
              {settings.teacherName && <span>Prof. <strong>{settings.teacherName}</strong></span>}
              {settings.teacherName && settings.subject && <span> · </span>}
              {settings.subject && <span>{settings.subject}</span>}
            </div>
          )}
        </div>
      </header>

      <table className="print-table">
        <thead>
          <tr>
            <th className="col-num" rowSpan={2}>
              N°
            </th>
            <th className="col-name" rowSpan={2}>
              Nom et prénom
            </th>
            <th className="trim-head trim-t1" colSpan={4}>
              Premier trimestre
            </th>
            <th className="trim-head trim-t2" colSpan={4}>
              Deuxième trimestre
            </th>
            <th className="trim-head trim-t3" colSpan={4}>
              Dernier trimestre
            </th>
          </tr>
          <tr>
            <th className="sub-head trim-t1 is-bold">
              <span>+ / −</span>
            </th>
            <th className="sub-head trim-t1">
              <span>Évaluation continue</span>
            </th>
            <th className="sub-head trim-t1">
              <span>Devoir / 20</span>
            </th>
            <th className="sub-head trim-t1">
              <span>Composition / 20</span>
            </th>

            <th className="sub-head trim-t2 is-bold">
              <span>+ / −</span>
            </th>
            <th className="sub-head trim-t2">
              <span>Évaluation continue</span>
            </th>
            <th className="sub-head trim-t2">
              <span>Devoir / 20</span>
            </th>
            <th className="sub-head trim-t2">
              <span>Composition / 20</span>
            </th>

            <th className="sub-head trim-t3 is-bold">
              <span>+ / −</span>
            </th>
            <th className="sub-head trim-t3">
              <span>Évaluation continue</span>
            </th>
            <th className="sub-head trim-t3">
              <span>Devoir / 20</span>
            </th>
            <th className="sub-head trim-t3">
              <span>Composition / 20</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: totalRows }).map((_, idx) => {
            const student = classGroup.students[idx];
            const pm1 = student ? student.t1.points : 0;
            const pm2 = student ? student.t2.points : 0;
            const pm3 = student ? student.t3.points : 0;

            return (
              <tr key={student ? student.id : `empty-${idx}`}>
                <td className="cell-num tabular-nums">{String(idx + 1).padStart(2, '0')}</td>
                <td className="cell-name" dir="auto">
                  {student ? `${student.lastName} ${student.firstName}`.trim() : ''}
                </td>

                {/* T1 */}
                <td className={`cell-pm cell-pm-t1 tabular-nums ${pm1 > 0 ? 'is-pos' : pm1 < 0 ? 'is-neg' : ''}`}>
                  {student && pm1 !== 0 ? formatPoints(pm1) : ''}
                </td>
                <td className="cell-grade tabular-nums">{student?.t1.evalContinue ?? ''}</td>
                <td className="cell-grade tabular-nums">{student?.t1.devoir ?? ''}</td>
                <td className="cell-grade tabular-nums">{student?.t1.composition ?? ''}</td>

                {/* T2 */}
                <td className={`cell-pm cell-pm-t2 tabular-nums ${pm2 > 0 ? 'is-pos' : pm2 < 0 ? 'is-neg' : ''}`}>
                  {student && pm2 !== 0 ? formatPoints(pm2) : ''}
                </td>
                <td className="cell-grade tabular-nums">{student?.t2.evalContinue ?? ''}</td>
                <td className="cell-grade tabular-nums">{student?.t2.devoir ?? ''}</td>
                <td className="cell-grade tabular-nums">{student?.t2.composition ?? ''}</td>

                {/* T3 */}
                <td className={`cell-pm cell-pm-t3 tabular-nums ${pm3 > 0 ? 'is-pos' : pm3 < 0 ? 'is-neg' : ''}`}>
                  {student && pm3 !== 0 ? formatPoints(pm3) : ''}
                </td>
                <td className="cell-grade tabular-nums">{student?.t3.evalContinue ?? ''}</td>
                <td className="cell-grade tabular-nums">{student?.t3.devoir ?? ''}</td>
                <td className="cell-grade tabular-nums">{student?.t3.composition ?? ''}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
};
