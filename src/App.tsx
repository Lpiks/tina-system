import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FolderPlus,
  Printer,
  Search,
  Settings,
  Trash2,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import { exportVectorPdf } from './utils/exportVectorPdf';
import { mergeImportedClasses, parseExcelWorkbook } from './utils/importExcel';
import { INITIAL_STATE } from './data/initialClasses';
import type { AppState, ClassGroup, SchoolSettings, Student, TrimesterKey } from './types';
import {
  computeMoyenne,
  downloadBackupJson,
  formatPoints,
  loadAppState,
  saveAppState,
  sortStudentsArabic,
} from './utils/gradebook';
import { ConfirmModal, CustomSelect, ToastContainer, type ToastItem } from './components/ui/Modals';
import { ClassModal } from './components/ClassModal';
import { StudentModal } from './components/StudentModal';
import { SettingsModal } from './components/SettingsModal';
import { PrintSheet } from './components/PrintSheet';

export function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [search, setSearch] = useState('');
  const [previewPdf, setPreviewPdf] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [isOffline, setIsOffline] = useState(() => !navigator.onLine);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Modals
  const [classModal, setClassModal] = useState<{ open: boolean; mode: 'create' | 'rename' }>({
    open: false,
    mode: 'create',
  });
  const [studentModal, setStudentModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    student?: Student;
  }>({ open: false, mode: 'create' });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    danger?: boolean;
    onConfirm: () => void;
  }>({ open: false, title: '', description: '', onConfirm: () => {} });

  // Persist to localStorage on every state change
  useEffect(() => {
    saveAppState(state);
  }, [state]);

  // Track online/offline status
  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const pushToast = (message: string, tone: ToastItem['tone'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  };

  const activeClass = useMemo(
    () => state.classes.find((c) => c.id === state.activeClassId) ?? state.classes[0],
    [state.classes, state.activeClassId]
  );

  const filteredStudents = useMemo(() => {
    if (!activeClass) return [];
    const q = search.trim().toLowerCase();
    if (!q) return activeClass.students;
    return activeClass.students.filter((s) =>
      `${s.lastName} ${s.firstName}`.toLowerCase().includes(q)
    );
  }, [activeClass, search]);

  const stats = useMemo(() => {
    const list = activeClass?.students ?? [];
    const t = state.activeTrimester;
    let positive = 0;
    let negative = 0;
    let graded = 0;
    for (const s of list) {
      const g = s[t];
      if (g.points > 0) positive++;
      if (g.points < 0) negative++;
      if (g.evalContinue || g.devoir || g.composition) graded++;
    }
    return { total: list.length, positive, negative, graded };
  }, [activeClass, state.activeTrimester]);

  const updateClass = (classId: string, updater: (c: ClassGroup) => ClassGroup) => {
    setState((prev) => ({
      ...prev,
      classes: prev.classes.map((c) => (c.id === classId ? updater(c) : c)),
    }));
  };

  const handlePointDelta = (studentId: string, delta: number) => {
    const t = state.activeTrimester;
    updateClass(activeClass.id, (c) => ({
      ...c,
      students: c.students.map((s) =>
        s.id === studentId ? { ...s, [t]: { ...s[t], points: s[t].points + delta } } : s
      ),
    }));
  };

  const handleClassModalSubmit = (data: { name: string; level: string; bulkLines?: string }) => {
    if (classModal.mode === 'create') {
      const newId = `cls-${Date.now().toString(36)}`;
      const lines = (data.bulkLines ?? '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const students: Student[] = lines.map((line, i) => {
        const parts = line.split(/\s+/);
        const lastName = parts[0] ?? line;
        const firstName = parts.slice(1).join(' ');
        return {
          id: `${newId}-s-${i + 1}`,
          lastName,
          firstName,
          t1: { points: 0, evalContinue: '', devoir: '', composition: '' },
          t2: { points: 0, evalContinue: '', devoir: '', composition: '' },
          t3: { points: 0, evalContinue: '', devoir: '', composition: '' },
        };
      });
      const newClass: ClassGroup = {
        id: newId,
        name: data.name,
        level: data.level,
        createdAt: new Date().toISOString(),
        students,
      };
      setState((prev) => ({
        ...prev,
        classes: [...prev.classes, newClass],
        activeClassId: newId,
      }));
      pushToast(`Classe ${data.name} créée (${students.length} élèves)`, 'success');
    } else if (activeClass) {
      updateClass(activeClass.id, (c) => ({ ...c, name: data.name, level: data.level }));
      pushToast(`Classe renommée en ${data.name}`, 'success');
    }
    setClassModal({ open: false, mode: 'create' });
  };

  const handleDeleteClass = () => {
    if (!activeClass || state.classes.length <= 1) {
      pushToast('Impossible de supprimer la dernière classe', 'danger');
      return;
    }
    setConfirmState({
      open: true,
      title: `Supprimer ${activeClass.name} ?`,
      description: `Tous les élèves (${activeClass.students.length}) et leurs notes de cette classe seront supprimés.`,
      danger: true,
      onConfirm: () => {
        setState((prev) => {
          const remaining = prev.classes.filter((c) => c.id !== activeClass.id);
          return {
            ...prev,
            classes: remaining,
            activeClassId: remaining[0].id,
          };
        });
        setConfirmState((s) => ({ ...s, open: false }));
        pushToast(`Classe ${activeClass.name} supprimée`, 'info');
      },
    });
  };

  const handleSaveStudent = (payload: {
    lastName: string;
    firstName: string;
    points?: number;
    evalContinue?: string;
    devoir?: string;
    composition?: string;
    observation?: string;
  }) => {
    const t = state.activeTrimester;
    if (studentModal.mode === 'create') {
      const newStudent: Student = {
        id: `${activeClass.id}-s-${Date.now().toString(36)}`,
        lastName: payload.lastName,
        firstName: payload.firstName,
        t1: { points: 0, evalContinue: '', devoir: '', composition: '', observation: '' },
        t2: { points: 0, evalContinue: '', devoir: '', composition: '', observation: '' },
        t3: { points: 0, evalContinue: '', devoir: '', composition: '', observation: '' },
        [t]: {
          points: payload.points ?? 0,
          evalContinue: payload.evalContinue ?? '',
          devoir: payload.devoir ?? '',
          composition: payload.composition ?? '',
          observation: payload.observation ?? '',
        },
      };
      updateClass(activeClass.id, (c) => ({
        ...c,
        students: [...c.students, newStudent],
      }));
      pushToast(`${payload.lastName} ${payload.firstName} ajouté(e)`, 'success');
    } else if (studentModal.student) {
      const targetId = studentModal.student.id;
      updateClass(activeClass.id, (c) => ({
        ...c,
        students: c.students.map((s) =>
          s.id === targetId
            ? {
                ...s,
                lastName: payload.lastName,
                firstName: payload.firstName,
                [t]: {
                  ...s[t],
                  points: payload.points ?? s[t].points,
                  evalContinue: payload.evalContinue ?? s[t].evalContinue,
                  devoir: payload.devoir ?? s[t].devoir,
                  composition: payload.composition ?? s[t].composition,
                  observation: payload.observation ?? s[t].observation,
                },
              }
            : s
        ),
      }));
      pushToast('Élève mis à jour', 'success');
    }
    setStudentModal({ open: false, mode: 'create' });
  };

  const handleDeleteStudent = (student: Student) => {
    setConfirmState({
      open: true,
      title: 'Supprimer cet élève ?',
      description: `${student.lastName} ${student.firstName} sera retiré(e) de ${activeClass.name}.`,
      danger: true,
      onConfirm: () => {
        updateClass(activeClass.id, (c) => ({
          ...c,
          students: c.students.filter((s) => s.id !== student.id),
        }));
        setConfirmState((s) => ({ ...s, open: false }));
        pushToast('Élève supprimé', 'info');
      },
    });
  };

  const handleSortStudents = () => {
    updateClass(activeClass.id, (c) => ({
      ...c,
      students: sortStudentsArabic(c.students),
    }));
    pushToast('Liste triée par ordre alphabétique', 'info');
  };

  const handleSaveSettings = (next: SchoolSettings) => {
    setState((prev) => ({ ...prev, settings: next }));
    pushToast('Paramètres enregistrés', 'success');
  };

  const handleImportBackup = (jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText) as AppState;
      if (!parsed || !Array.isArray(parsed.classes) || parsed.classes.length === 0) {
        pushToast('Fichier de sauvegarde invalide', 'danger');
        return;
      }
      setState(parsed);
      setSettingsOpen(false);
      pushToast('Sauvegarde restaurée avec succès', 'success');
    } catch {
      pushToast('Erreur de lecture du fichier JSON', 'danger');
    }
  };

  const handleImportExcel = async (file: File) => {
    try {
      const buffer = await file.arrayBuffer();
      const imported = parseExcelWorkbook(buffer);
      if (imported.length === 0) {
        pushToast('Aucune classe ou élève trouvé dans ce fichier Excel', 'danger');
        return;
      }
      const { nextClasses, addedCount, updatedCount, gradesCount, lastClassId } =
        mergeImportedClasses(state.classes, imported, state.activeTrimester);
      setState((prev) => ({
        ...prev,
        classes: nextClasses,
        activeClassId: lastClassId ?? prev.activeClassId,
      }));
      setSettingsOpen(false);
      setClassModal({ open: false, mode: 'create' });
      pushToast(
        `Excel importé : ${addedCount} ajoutée(s), ${updatedCount} mise(s) à jour${
          gradesCount > 0 ? ` (${gradesCount} notes)` : ''
        }`,
        'success'
      );
    } catch {
      pushToast('Impossible de lire ce fichier Excel', 'danger');
    }
  };

  const handleRequestReset = () => {
    setConfirmState({
      open: true,
      title: 'Réinitialiser toutes les données ?',
      description:
        'Cela restaurera les 4 classes initiales (1AM2, 1AM3, 2AM2, 2AM3) et effacera vos modifications locales.',
      danger: true,
      onConfirm: () => {
        setState(INITIAL_STATE);
        setConfirmState((s) => ({ ...s, open: false }));
        setSettingsOpen(false);
        pushToast('Données réinitialisées', 'info');
      },
    });
  };

  const handleDownloadPdf = () => {
    if (!activeClass || exportingPdf) return;
    setExportingPdf(true);
    try {
      const filename = exportVectorPdf(activeClass, state.settings, state.activeTrimester);
      pushToast(`${filename} téléchargée`, 'success');
    } catch {
      pushToast('Erreur PDF — ouverture impression', 'danger');
      window.print();
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="app-shell">
      {/* Interactive Mobile-First UI (Hidden during Print) */}
      <div className="app-ui no-print">
        <header className="topbar">
          <div className="brand">
            <div className="brand-mark">LF</div>
            <div>
              <h1 className="brand-title">Les Fiches</h1>
              <div className="brand-sub">
                {isOffline ? (
                  <span className="status-pill is-offline">
                    <WifiOff size={11} /> Hors-ligne
                  </span>
                ) : (
                  <span className="status-pill">Prêt hors-ligne</span>
                )}
              </div>
            </div>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn-secondary btn-compact"
              onClick={() => setPreviewPdf((p) => !p)}
              title="Aperçu fiche A4"
            >
              {previewPdf ? <EyeOff size={16} /> : <Eye size={16} />}
              <span className="hide-xs">{previewPdf ? 'Éditeur' : 'Aperçu A4'}</span>
            </button>

            <button
              type="button"
              className="btn-primary btn-compact"
              onClick={handleDownloadPdf}
              disabled={exportingPdf}
              title="Télécharger directement le PDF A4"
            >
              <Download size={16} />
              <span>{exportingPdf ? 'PDF...' : 'PDF'}</span>
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={() => setSettingsOpen(true)}
              aria-label="Paramètres"
              title="Paramètres & Sauvegarde"
            >
              <Settings size={18} />
            </button>
          </div>
        </header>

        {/* Class Tabs */}
        <nav className="class-tabs-bar" aria-label="Classes">
          <div className="class-tabs-scroll">
            {state.classes.map((cls) => {
              const active = cls.id === activeClass?.id;
              return (
                <button
                  key={cls.id}
                  type="button"
                  className={`class-tab ${active ? 'is-active' : ''}`}
                  onClick={() => setState((prev) => ({ ...prev, activeClassId: cls.id }))}
                >
                  <span>{cls.name}</span>
                  <span className="tab-count tabular-nums">{cls.students.length}</span>
                </button>
              );
            })}
            <button
              type="button"
              className="class-tab is-add"
              onClick={() => setClassModal({ open: true, mode: 'create' })}
            >
              <FolderPlus size={14} />
              <span>Classe</span>
            </button>
          </div>
        </nav>

        {!previewPdf ? (
          <main className="main-content">
            {/* Toolbar: Trimester + Class Actions */}
            <section className="toolbar-card">
              <div className="toolbar-row">
                <div className="toolbar-select">
                  <CustomSelect<TrimesterKey>
                    value={state.activeTrimester}
                    onChange={(next) => setState((prev) => ({ ...prev, activeTrimester: next }))}
                    ariaLabel="Trimestre actif"
                    compact
                    options={[
                      { value: 't1', label: '1er Trimestre', badge: 'T1' },
                      { value: 't2', label: '2e Trimestre', badge: 'T2' },
                      { value: 't3', label: '3e Trimestre', badge: 'T3' },
                    ]}
                  />
                </div>

                <div className="toolbar-btns">
                  <button
                    type="button"
                    className="btn-primary btn-compact"
                    onClick={() => setStudentModal({ open: true, mode: 'create' })}
                  >
                    <UserPlus size={15} />
                    <span>Élève</span>
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={handleSortStudents}
                    title="Trier A→Z"
                    aria-label="Trier les élèves"
                  >
                    <ArrowUpDown size={16} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setClassModal({ open: true, mode: 'rename' })}
                    title="Renommer la classe"
                    aria-label="Renommer la classe"
                  >
                    <Edit3 size={16} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn is-danger"
                    onClick={handleDeleteClass}
                    title="Supprimer la classe"
                    aria-label="Supprimer la classe"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              {/* Search + KPI strip */}
              <div className="search-kpi-row">
                <div className="search-box">
                  <Search size={15} className="search-icon" />
                  <input
                    type="search"
                    dir="auto"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Rechercher un élève..."
                  />
                </div>

                <div className="kpi-strip">
                  <span className="kpi-chip tabular-nums">
                    <strong>{stats.total}</strong> élèves
                  </span>
                  <span className="kpi-chip is-pos tabular-nums">
                    <strong>{stats.positive}</strong> +
                  </span>
                  <span className="kpi-chip is-neg tabular-nums">
                    <strong>{stats.negative}</strong> −
                  </span>
                  <span className="kpi-chip tabular-nums">
                    <strong>{stats.graded}</strong> notés
                  </span>
                </div>
              </div>
            </section>

            {/* Student Cards List */}
            <section className="student-list" aria-label="Liste des élèves">
              {filteredStudents.length === 0 ? (
                <div className="empty-state">
                  <p>Aucun élève trouvé.</p>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setStudentModal({ open: true, mode: 'create' })}
                  >
                    <UserPlus size={16} />
                    <span>Ajouter un élève</span>
                  </button>
                </div>
              ) : (
                filteredStudents.map((student) => {
                  const realIndex = activeClass.students.findIndex((s) => s.id === student.id);
                  const g = student[state.activeTrimester];
                  const moy = computeMoyenne(g);

                  return (
                    <article key={student.id} className="student-row">
                      <div className="student-left">
                        <span className="student-num tabular-nums">
                          {String(realIndex + 1).padStart(2, '0')}
                        </span>
                        <button
                          type="button"
                          className="student-name-btn"
                          onClick={() =>
                            setStudentModal({ open: true, mode: 'edit', student })
                          }
                        >
                          <span className="student-name" dir="auto">
                            {student.lastName} {student.firstName}
                          </span>
                          <span className="student-grades-mini tabular-nums">
                            {g.evalContinue || g.devoir || g.composition || g.observation ? (
                              <>
                                {(g.evalContinue || g.devoir || g.composition) && (
                                  <>
                                    Év: {g.evalContinue || '–'} · Dev: {g.devoir || '–'} · Comp:{' '}
                                    {g.composition || '–'}
                                    {moy && <strong> · Moy: {moy}</strong>}
                                  </>
                                )}
                                {g.observation && (
                                  <span className="obs-inline">
                                    {(g.evalContinue || g.devoir || g.composition) ? ' · ' : ''}
                                    {g.observation}
                                  </span>
                                )}
                              </>
                            ) : (
                              'Toucher pour saisir notes'
                            )}
                          </span>
                        </button>
                      </div>

                      <div className="student-right">
                        <div className="pm-control">
                          <button
                            type="button"
                            className="pm-btn is-minus"
                            onClick={() => handlePointDelta(student.id, -1)}
                            aria-label={`Retirer 1 point à ${student.lastName}`}
                          >
                            −
                          </button>
                          <span
                            className={`pm-val tabular-nums ${
                              g.points > 0 ? 'is-pos' : g.points < 0 ? 'is-neg' : ''
                            }`}
                          >
                            {formatPoints(g.points)}
                          </span>
                          <button
                            type="button"
                            className="pm-btn is-plus"
                            onClick={() => handlePointDelta(student.id, 1)}
                            aria-label={`Ajouter 1 point à ${student.lastName}`}
                          >
                            +
                          </button>
                        </div>

                        <button
                          type="button"
                          className="icon-btn-sm is-danger"
                          onClick={() => handleDeleteStudent(student)}
                          aria-label={`Supprimer ${student.lastName}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </section>
          </main>
        ) : (
          <main className="preview-wrapper">
            <div className="preview-banner">
              <span>Aperçu de la fiche A4 prête pour PDF ({activeClass.name})</span>
              <div className="preview-banner-actions">
                <button
                  type="button"
                  className="btn-primary btn-compact"
                  onClick={handleDownloadPdf}
                  disabled={exportingPdf}
                >
                  <Download size={15} />
                  <span>{exportingPdf ? 'Génération...' : 'Télécharger PDF'}</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary btn-compact"
                  onClick={handlePrintPdf}
                  title="Imprimer sur imprimante"
                >
                  <Printer size={15} />
                  <span>Imprimer</span>
                </button>
              </div>
            </div>
            <div className="preview-paper-frame">
              <PrintSheet
                classGroup={activeClass}
                settings={state.settings}
                activeTrimester={state.activeTrimester}
              />
            </div>
          </main>
        )}
      </div>

      {/* Dedicated A4 Print Output (Visible only when printing) */}
      <div className="print-only">
        {activeClass && (
          <PrintSheet
            classGroup={activeClass}
            settings={state.settings}
            activeTrimester={state.activeTrimester}
          />
        )}
      </div>

      {/* Modals */}
      <ClassModal
        open={classModal.open}
        mode={classModal.mode}
        initialName={classModal.mode === 'rename' ? activeClass?.name : ''}
        initialLevel={classModal.mode === 'rename' ? activeClass?.level : '1ère Année Moyenne'}
        onClose={() => setClassModal({ open: false, mode: 'create' })}
        onImportExcel={handleImportExcel}
        onSubmit={handleClassModalSubmit}
      />

      <StudentModal
        open={studentModal.open}
        mode={studentModal.mode}
        trimester={state.activeTrimester}
        student={studentModal.student}
        onClose={() => setStudentModal({ open: false, mode: 'create' })}
        onSave={handleSaveStudent}
      />

      <SettingsModal
        open={settingsOpen}
        settings={state.settings}
        onClose={() => setSettingsOpen(false)}
        onSaveSettings={handleSaveSettings}
        onExportBackup={() => {
          downloadBackupJson(state);
          pushToast('Sauvegarde JSON téléchargée', 'success');
        }}
        onImportBackup={handleImportBackup}
        onImportExcel={handleImportExcel}
        onRequestReset={handleRequestReset}
      />

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        danger={confirmState.danger}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export default App;
