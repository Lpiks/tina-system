import React from 'react';
import type { ClassGroup, SchoolSettings, TrimesterKey } from '../types';
import { computeMoyenne, formatPoints } from '../utils/gradebook';

export const PrintSheet: React.FC<{
  classGroup: ClassGroup;
  settings: SchoolSettings;
  activeTrimester: TrimesterKey;
}> = ({ classGroup, settings, activeTrimester }) => {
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
            <th className="col-pm" rowSpan={2}>
              <div>+ / −</div>
              <div className="col-pm-trim">({activeTrimester.toUpperCase()})</div>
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
            <th className="sub-head trim-t1">
              <span>Évaluation continue</span>
            </th>
            <th className="sub-head trim-t1">
              <span>Devoir / 20</span>
            </th>
            <th className="sub-head trim-t1">
              <span>Composition / 20</span>
            </th>
            <th className="sub-head trim-t1 is-bold">
              <span>Moyenne trimestrielle</span>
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
            <th className="sub-head trim-t2 is-bold">
              <span>Moyenne trimestrielle</span>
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
            <th className="sub-head trim-t3 is-bold">
              <span>Moyenne trimestrielle</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: totalRows }).map((_, idx) => {
            const student = classGroup.students[idx];
            const pm = student ? student[activeTrimester].points : 0;
            return (
              <tr key={student ? student.id : `empty-${idx}`}>
                <td className="cell-num tabular-nums">{String(idx + 1).padStart(2, '0')}</td>
                <td className="cell-name" dir="auto">
                  {student ? `${student.lastName} ${student.firstName}`.trim() : ''}
                </td>
                <td className={`cell-pm tabular-nums ${pm > 0 ? 'is-pos' : pm < 0 ? 'is-neg' : ''}`}>
                  {student && pm !== 0 ? formatPoints(pm) : ''}
                </td>

                {/* T1 */}
                <td className="cell-grade tabular-nums">{student?.t1.evalContinue ?? ''}</td>
                <td className="cell-grade tabular-nums">{student?.t1.devoir ?? ''}</td>
                <td className="cell-grade tabular-nums">{student?.t1.composition ?? ''}</td>
                <td className="cell-moy cell-moy-t1 tabular-nums">
                  {student ? computeMoyenne(student.t1) : ''}
                </td>

                {/* T2 */}
                <td className="cell-grade tabular-nums">{student?.t2.evalContinue ?? ''}</td>
                <td className="cell-grade tabular-nums">{student?.t2.devoir ?? ''}</td>
                <td className="cell-grade tabular-nums">{student?.t2.composition ?? ''}</td>
                <td className="cell-moy cell-moy-t2 tabular-nums">
                  {student ? computeMoyenne(student.t2) : ''}
                </td>

                {/* T3 */}
                <td className="cell-grade tabular-nums">{student?.t3.evalContinue ?? ''}</td>
                <td className="cell-grade tabular-nums">{student?.t3.devoir ?? ''}</td>
                <td className="cell-grade tabular-nums">{student?.t3.composition ?? ''}</td>
                <td className="cell-moy cell-moy-t3 tabular-nums">
                  {student ? computeMoyenne(student.t3) : ''}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
};
