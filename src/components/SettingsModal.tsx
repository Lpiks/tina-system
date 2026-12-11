import React, { useEffect, useRef, useState } from 'react';
import { Download, FileSpreadsheet, RotateCcw, Settings, Upload, X } from 'lucide-react';
import type { SchoolSettings } from '../types';

export const SettingsModal: React.FC<{
  open: boolean;
  settings: SchoolSettings;
  onClose: () => void;
  onSaveSettings: (next: SchoolSettings) => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => void;
  onImportExcel: (file: File) => void;
  onRequestReset: () => void;
}> = ({
  open,
  settings,
  onClose,
  onSaveSettings,
  onExportBackup,
  onImportBackup,
  onImportExcel,
  onRequestReset,
}) => {
  const [schoolName, setSchoolName] = useState(settings.schoolName);
  const [academicYear, setAcademicYear] = useState(settings.academicYear);
  const [teacherName, setTeacherName] = useState(settings.teacherName);
  const [subject, setSubject] = useState(settings.subject);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setSchoolName(settings.schoolName);
      setAcademicYear(settings.academicYear);
      setTeacherName(settings.teacherName);
      setSubject(settings.subject);
    }
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      schoolName: schoolName.trim(),
      academicYear: academicYear.trim(),
      teacherName: teacherName.trim(),
      subject: subject.trim(),
    });
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportBackup(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExcelChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onImportExcel(file);
    e.target.value = '';
  };

  return (
    <div className="modal-backdrop no-print" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title-icon">
            <Settings size={18} />
            <span>Paramètres & Sauvegarde</span>
          </h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSave} className="modal-form">
          <div className="form-grid-2">
            <div className="form-field">
              <label htmlFor="set-school">Établissement (en-tête PDF)</label>
              <input
                id="set-school"
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="Ex: CEM 1200 Logements Birtouta"
              />
            </div>
            <div className="form-field">
              <label htmlFor="set-year">Année scolaire</label>
              <input
                id="set-year"
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="2026 / 2027"
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-field">
              <label htmlFor="set-teacher">Professeur</label>
              <input
                id="set-teacher"
                type="text"
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                placeholder="Nom du professeur"
              />
            </div>
            <div className="form-field">
              <label htmlFor="set-subject">Matière</label>
              <input
                id="set-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Ex: Anglais / Français / Maths..."
              />
            </div>
          </div>

          <div className="backup-box">
            <div className="backup-title">Sauvegarde locale (100% hors-ligne)</div>
            <p className="backup-sub">
              Exportez vos classes et notes en fichier <code>.json</code> pour ne rien perdre si vous changez de téléphone.
            </p>
            <div className="backup-actions">
              <button type="button" className="btn-secondary" onClick={onExportBackup}>
                <Download size={15} />
                <span>Exporter JSON</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={15} />
                <span>Importer JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={handleFileChange}
              />
              <button
                type="button"
                className="btn-secondary"
                onClick={() => excelInputRef.current?.click()}
              >
                <FileSpreadsheet size={15} />
                <span>Importer Excel (.xlsx)</span>
              </button>
              <input
                ref={excelInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                className="sr-only"
                onChange={handleExcelChange}
              />
              <button type="button" className="btn-ghost-danger" onClick={onRequestReset}>
                <RotateCcw size={15} />
                <span>Réinitialiser</span>
              </button>
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Fermer
            </button>
            <button type="submit" className="btn-primary">
              Enregistrer
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
