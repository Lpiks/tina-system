import React, { useEffect, useRef, useState } from 'react';
import { FileSpreadsheet, Users, X } from 'lucide-react';
import { CustomSelect } from './ui/Modals';

export const ClassModal: React.FC<{
  open: boolean;
  mode: 'create' | 'rename';
  initialName?: string;
  initialLevel?: string;
  onClose: () => void;
  onImportExcel?: (file: File) => void;
  onSubmit: (data: { name: string; level: string; bulkLines?: string }) => void;
}> = ({
  open,
  mode,
  initialName = '',
  initialLevel = '1ère Année Moyenne',
  onClose,
  onImportExcel,
  onSubmit,
}) => {
  const [name, setName] = useState(initialName);
  const [level, setLevel] = useState(initialLevel);
  const [bulkLines, setBulkLines] = useState('');
  const excelInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setName(initialName);
      setLevel(initialLevel);
      setBulkLines('');
    }
  }, [open, initialName, initialLevel]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit({ name: name.trim(), level, bulkLines });
  };

  return (
    <div className="modal-backdrop no-print" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title-icon">
            <Users size={18} />
            <span>{mode === 'create' ? 'Nouvelle classe' : 'Modifier la classe'}</span>
          </h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          {mode === 'create' && onImportExcel && (
            <div className="excel-import-banner">
              <div>
                <strong>Importer depuis Excel (.xlsx)</strong>
                <p>Lecture seule — votre fichier Excel ne sera pas modifié.</p>
              </div>
              <button
                type="button"
                className="btn-secondary btn-compact"
                onClick={() => excelInputRef.current?.click()}
              >
                <FileSpreadsheet size={15} />
                <span>Choisir .xlsx</span>
              </button>
              <input
                ref={excelInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportExcel(file);
                  e.target.value = '';
                }}
              />
            </div>
          )}

          <div className="form-field">
            <label htmlFor="class-name-input">Nom de la classe (ex: 3AM1, 4AM2)</label>
            <input
              id="class-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: 3AM1"
              autoFocus
              required
            />
          </div>

          <div className="form-field">
            <label>Niveau</label>
            <CustomSelect
              value={level}
              onChange={setLevel}
              ariaLabel="Niveau de la classe"
              options={[
                { value: '1ère Année Moyenne', label: '1ère Année Moyenne (1AM)' },
                { value: '2ème Année Moyenne', label: '2ème Année Moyenne (2AM)' },
                { value: '3ème Année Moyenne', label: '3ème Année Moyenne (3AM)' },
                { value: '4ème Année Moyenne', label: '4ème Année Moyenne (4AM)' },
                { value: 'Autre', label: 'Autre niveau' },
              ]}
            />
          </div>

          {mode === 'create' && (
            <div className="form-field">
              <label htmlFor="bulk-students-input">
                Liste des élèves (optionnel — un élève par ligne: <em>Nom Prénom</em>)
              </label>
              <textarea
                id="bulk-students-input"
                rows={5}
                dir="auto"
                value={bulkLines}
                onChange={(e) => setBulkLines(e.target.value)}
                placeholder={'أيت واعمر معاذ\nإسعاد ألاء\n...'}
              />
            </div>
          )}

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="btn-primary" disabled={!name.trim()}>
              {mode === 'create' ? 'Créer la classe' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
