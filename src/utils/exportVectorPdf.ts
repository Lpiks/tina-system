import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { ClassGroup, SchoolSettings, TrimesterKey } from '../types';
import { computeMoyenne, formatPoints } from './gradebook';

const SUB_HEADERS = [
  'Évaluation continue',
  'Devoir / 20',
  'Composition / 20',
  'Moyenne',
];

export function exportVectorPdf(
  classGroup: ClassGroup,
  settings: SchoolSettings,
  activeTrimester: TrimesterKey
): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = 210;
  const marginX = 7;
  const usableW = pageWidth - marginX * 2; // 196mm

  // 1. Header Banner (Vector text + rounded purple pill)
  doc.setFillColor(109, 40, 217); // #6d28d9
  doc.roundedRect(marginX, 7, 30, 6.2, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text(`Classe : ${classGroup.name}`, marginX + 15, 11.2, { align: 'center' });

  if (settings.schoolName) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text(settings.schoolName, marginX, 16.5);
  }

  // Center title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(30, 27, 75);
  doc.text("FICHE DE SUIVI & D'ÉVALUATION", pageWidth / 2, 10.8, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `${classGroup.level} · ${classGroup.students.length} élèves`,
    pageWidth / 2,
    15.3,
    { align: 'center' }
  );

  // Right metadata
  const rightX = pageWidth - marginX;
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  if (settings.academicYear) {
    doc.setFont('helvetica', 'normal');
    doc.text(`Année scolaire : ${settings.academicYear}`, rightX, 11, { align: 'right' });
  }
  const profParts = [
    settings.teacherName ? `Prof. ${settings.teacherName}` : '',
    settings.subject || '',
  ].filter(Boolean);
  if (profParts.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.text(profParts.join(' · '), rightX, 15.8, { align: 'right' });
  }

  // Purple header divider rule
  doc.setDrawColor(109, 40, 217);
  doc.setLineWidth(0.5);
  doc.line(marginX, 18.5, pageWidth - marginX, 18.5);

  // 2. Table Data (45 rows minimum)
  const totalRows = Math.max(45, classGroup.students.length);
  const pmHeaderLabel = `+ / - (${activeTrimester.toUpperCase()})`;

  const bodyRows = Array.from({ length: totalRows }).map((_, idx) => {
    const s = classGroup.students[idx];
    const pm = s ? s[activeTrimester].points : 0;
    return [
      String(idx + 1).padStart(2, '0'),
      s ? `${s.lastName} ${s.firstName}`.trim() : '',
      s && pm !== 0 ? formatPoints(pm) : '',
      s?.t1.evalContinue ?? '',
      s?.t1.devoir ?? '',
      s?.t1.composition ?? '',
      s ? computeMoyenne(s.t1) : '',
      s?.t2.evalContinue ?? '',
      s?.t2.devoir ?? '',
      s?.t2.composition ?? '',
      s ? computeMoyenne(s.t2) : '',
      s?.t3.evalContinue ?? '',
      s?.t3.devoir ?? '',
      s?.t3.composition ?? '',
      s ? computeMoyenne(s.t3) : '',
    ];
  });

  const colStyles: Record<number, { cellWidth: number; halign?: 'left' | 'center' | 'right' }> = {
    0: { cellWidth: 7, halign: 'center' },
    1: { cellWidth: 55, halign: 'left' },
    2: { cellWidth: 9, halign: 'center' },
  };
  for (let c = 3; c <= 14; c++) {
    colStyles[c] = { cellWidth: 10.4, halign: 'center' };
  }

  autoTable(doc, {
    startY: 20.5,
    margin: { left: marginX, right: marginX, bottom: 5 },
    tableWidth: usableW,
    theme: 'grid',
    head: [
      [
        { content: 'N°', rowSpan: 2, styles: { fillColor: [241, 245, 249], textColor: [51, 65, 85], fontStyle: 'bold', fontSize: 8 } },
        { content: 'Nom et prénom', rowSpan: 2, styles: { fillColor: [241, 245, 249], textColor: [30, 27, 75], fontStyle: 'bold', fontSize: 10 } },
        { content: '', rowSpan: 2, styles: { fillColor: [237, 233, 254], textColor: [91, 33, 182] } },
        { content: 'Premier trimestre', colSpan: 4, styles: { fillColor: [207, 250, 254], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8 } },
        { content: 'Deuxième trimestre', colSpan: 4, styles: { fillColor: [220, 252, 231], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8 } },
        { content: 'Dernier trimestre', colSpan: 4, styles: { fillColor: [254, 243, 199], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8 } },
      ],
      [
        // 12 empty strings here — rotated text is drawn vector-sharp in didDrawCell
        ...SUB_HEADERS.map((_, i) => ({
          content: '',
          styles: {
            fillColor: i === 3 ? ([165, 243, 252] as [number, number, number]) : ([207, 250, 254] as [number, number, number]),
            minCellHeight: 25,
          },
        })),
        ...SUB_HEADERS.map((_, i) => ({
          content: '',
          styles: {
            fillColor: i === 3 ? ([187, 247, 208] as [number, number, number]) : ([220, 252, 231] as [number, number, number]),
            minCellHeight: 25,
          },
        })),
        ...SUB_HEADERS.map((_, i) => ({
          content: '',
          styles: {
            fillColor: i === 3 ? ([253, 230, 138] as [number, number, number]) : ([254, 243, 199] as [number, number, number]),
            minCellHeight: 25,
          },
        })),
      ],
    ],
    body: bodyRows,
    columnStyles: colStyles,
    styles: {
      font: 'helvetica',
      fontSize: 7.5,
      lineColor: [148, 163, 184],
      lineWidth: 0.2,
      cellPadding: { top: 0.9, right: 1.2, bottom: 0.9, left: 1.5 },
      valign: 'middle',
      minCellHeight: 5.1,
      textColor: [15, 23, 42],
    },
    headStyles: {
      lineColor: [51, 65, 85],
      lineWidth: 0.25,
      halign: 'center',
      valign: 'middle',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    didParseCell: (data) => {
      if (data.section !== 'body') return;
      const col = data.column.index;
      if (col === 0) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.textColor = [71, 85, 105];
      } else if (col === 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fontSize = 7.8;
      } else if (col === 2) {
        data.cell.styles.fillColor = [245, 243, 255];
        data.cell.styles.fontStyle = 'bold';
        const txt = String(data.cell.raw ?? '');
        if (txt.startsWith('+')) data.cell.styles.textColor = [4, 120, 87];
        else if (txt.startsWith('-')) data.cell.styles.textColor = [185, 28, 28];
      } else if (col === 6) {
        data.cell.styles.fillColor = [235, 252, 254];
        data.cell.styles.fontStyle = 'bold';
      } else if (col === 10) {
        data.cell.styles.fillColor = [238, 253, 243];
        data.cell.styles.fontStyle = 'bold';
      } else if (col === 14) {
        data.cell.styles.fillColor = [254, 250, 232];
        data.cell.styles.fontStyle = 'bold';
      }
    },
    didDrawCell: (data) => {
      if (data.section !== 'head') return;
      // Draw vertical "+ / - (T1)" in row 0, col 2
      if (data.row.index === 0 && data.column.index === 2) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(91, 33, 182);
        const cx = data.cell.x + data.cell.width / 2 + 1.1;
        const bottomY = data.cell.y + data.cell.height - 3.5;
        doc.text(pmHeaderLabel, cx, bottomY, { angle: 90 });
      }
      // Draw vertical trimester sub-headers in row 1, cols 3..14
      if (data.row.index === 1 && data.column.index >= 3) {
        const subIdx = (data.column.index - 3) % 4;
        const label = SUB_HEADERS[subIdx];
        doc.setFont('helvetica', subIdx === 3 ? 'bold' : 'normal');
        doc.setFontSize(7.2);
        doc.setTextColor(30, 41, 59);
        const cx = data.cell.x + data.cell.width / 2 + 0.9;
        const bottomY = data.cell.y + data.cell.height - 2;
        doc.text(label, cx, bottomY, { angle: 90 });
      }
    },
  });

  const safeName = classGroup.name.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `Fiche-${safeName}.pdf`;
  doc.save(filename);
  return filename;
}
