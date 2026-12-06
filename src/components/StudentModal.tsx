import React, { useEffect, useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import type { Student, TrimesterKey } from '../types';
import { computeMoyenne, getTrimesterLabel } from '../utils/gradebook';

export const StudentModal: React.FC<{
  open: boolean;
  mode: 'create' | 'edit';
  trimester: TrimesterKey;
  student?: Student;
  onClose: () => void;
  onSave: (payload: {
    lastName: string;
    firstName: string;
    points?: number;
    evalContinue?: string;
    devoir?: string;
    composition?: string;
  }) => void;
}> = ({ open, mode, trimester, student, onClose, onSave }) => {
  const [lastName, setLastName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [points, setPoints] = useState(0);
  const [evalContinue, setEvalContinue] = useState('');
  const [devoir, setDevoir] = useState('');
  const [composition, setComposition] = useState('');

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && student) {
      setLastName(student.lastName);
      setFirstName(student.firstName);
      const g = student[trimester];
      setPoints(g.points);
      setEvalContinue(g.evalContinue);
      setDevoir(g.devoir);
      setComposition(g.composition);
    } else {
      setLastName('');
      setFirstName('');
      setPoints(0);
      setEvalContinue('');
      setDevoir('');
      setComposition('');
    }
  }, [open, mode, student, trimester]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const previewMoy = computeMoyenne({
    points,
    evalContinue,
    devoir,
    composition,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lastName.trim() && !firstName.trim()) return;
    onSave({
      lastName: lastName.trim(),
      firstName: firstName.trim(),
      points,
      evalContinue: evalContinue.trim(),
      devoir: devoir.trim(),
      composition: composition.trim(),
    });
  };

  return (
    <div className="modal-backdrop no-print" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title-icon">
            <UserPlus size={18} />
            <span>{mode === 'create' ? 'Ajouter un élève' : 'Modifier élève & notes'}</span>
          </h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-grid-2">
            <div className="form-field">
              <label htmlFor="student-ln">Nom (اللقب)</label>
              <input
                id="student-ln"
                type="text"
                dir="auto"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Ex: تواتي"
                autoFocus
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="student-fn">Prénom (الاسم)</label>
              <input
                id="student-fn"
                type="text"
                dir="auto"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Ex: وفاء"
              />
            </div>
          </div>

          <div className="trim-box">
            <div className="trim-box-head">
              <span>{getTrimesterLabel(trimester)}</span>
              {previewMoy && (
                <span className="moy-badge tabular-nums">Moy: {previewMoy} / 20</span>
              )}
            </div>

            <div className="points-stepper-row">
              <span>Points (+ / -)</span>
              <div className="stepper-group">
                <button
                  type="button"
                  className="step-btn is-minus"
                  onClick={() => setPoints((p) => p - 1)}
                >
                  −1
                </button>
                <span
                  className={`points-readout tabular-nums ${
                    points > 0 ? 'is-pos' : points < 0 ? 'is-neg' : ''
                  }`}
                >
                  {points > 0 ? `+${points}` : points}
                </span>
                <button
                  type="button"
                  className="step-btn is-plus"
                  onClick={() => setPoints((p) => p + 1)}
                >
                  +1
                </button>
              </div>
            </div>

            <div className="form-grid-3">
              <div className="form-field">
                <label htmlFor="grade-eval">Éval. continue</label>
                <input
                  id="grade-eval"
                  type="text"
                  inputMode="decimal"
                  className="tabular-nums"
                  value={evalContinue}
                  onChange={(e) => setEvalContinue(e.target.value)}
                  placeholder="/20"
                />
              </div>
              <div className="form-field">
                <label htmlFor="grade-dev">Devoir</label>
                <input
                  id="grade-dev"
                  type="text"
                  inputMode="decimal"
                  className="tabular-nums"
                  value={devoir}
                  onChange={(e) => setDevoir(e.target.value)}
                  placeholder="/20"
                />
              </div>
              <div className="form-field">
                <label htmlFor="grade-comp">Composition</label>
                <input
                  id="grade-comp"
                  type="text"
                  inputMode="decimal"
                  className="tabular-nums"
                  value={composition}
                  onChange={(e) => setComposition(e.target.value)}
                  placeholder="/20"
                />
              </div>
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="btn-primary">
              {mode === 'create' ? 'Ajouter' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
