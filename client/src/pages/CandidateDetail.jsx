import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useToast } from '../App';

const STAGE_ORDER = ['Screened', 'Shortlisted', 'Interviewed', 'Offer', 'Hired'];
const TERMINAL = ['Rejected', 'Withdrawn'];
const ALL_STAGES = [...STAGE_ORDER, ...TERMINAL];

const fmt = (n) => n ? `R ${Number(n).toLocaleString()}` : '—';
const fmtDate = (d) => d ? new Date(d).toLocaleString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
const fmtDateOnly = (d) => d ? new Date(d).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

function InfoRow({ label, value, wide }) {
  if (!value) return null;
  return (
    <div style={{ marginBottom: 12, gridColumn: wide ? 'span 2' : 'span 1' }}>
      <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.7px', color: 'var(--text-muted)', marginBottom: 3, fontWeight: 700 }}>{label}</div>
      <div style={{ fontSize: 13.5, color: 'var(--text)', lineHeight: 1.5 }}>{value}</div>
    </div>
  );
}

export default function CandidateDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const showToast = useToast();

  const [candidate, setCandidate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState('');
  const [noteAuthor, setNoteAuthor] = useState('Recruiter');
  const [addingNote, setAddingNote] = useState(false);
  const [stageNote, setStageNote] = useState('');
  const [showStageInput, setShowStageInput] = useState(false);
  const [pendingStage, setPendingStage] = useState(null);
  const [cvFiles, setCvFiles] = useState([]);
  const [cvUploading, setCvUploading] = useState(false);

  const load = () => {
    api.getCandidate(id).then(c => { setCandidate(c); setLoading(false); }).catch(() => setLoading(false));
    api.getCVFiles(id).then(setCvFiles).catch(() => {});
  };

  useEffect(() => { load(); }, [id]);

  const handleStageClick = (stage) => {
    if (stage === candidate.stage) return;
    setPendingStage(stage);
    setShowStageInput(true);
  };

  const confirmStage = async () => {
    if (!pendingStage) return;
    try {
      await api.updateStage(id, { stage: pendingStage, note: stageNote });
      showToast(`Stage updated to ${pendingStage}`);
      setShowStageInput(false);
      setStageNote('');
      setPendingStage(null);
      load();
    } catch (err) {
      showToast('Failed to update stage', 'error');
    }
  };

  const handleAddNote = async () => {
    if (!noteText.trim()) return;
    setAddingNote(true);
    try {
      await api.addNote(id, { note: noteText, created_by: noteAuthor || 'Recruiter' });
      setNoteText('');
      showToast('Note added');
      load();
    } catch {
      showToast('Failed to add note', 'error');
    }
    setAddingNote(false);
  };

  const handleDeleteNote = async (noteId) => {
    if (!window.confirm('Delete this note?')) return;
    try {
      await api.deleteNote(id, noteId);
      showToast('Note deleted');
      load();
    } catch { showToast('Failed to delete', 'error'); }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete ${candidate.name} permanently? This cannot be undone.`)) return;
    await api.deleteCandidate(id);
    showToast('Candidate deleted');
    navigate('/candidates');
  };

  const handleCVAttach = async (file) => {
    if (!file) return;
    if (!file.name.match(/\.(pdf|docx|doc)$/i)) { showToast('Only PDF or Word files', 'error'); return; }
    setCvUploading(true);
    try {
      const fd = new FormData();
      fd.append('cv', file);
      await api.attachCV(id, fd);
      showToast('CV attached');
      api.getCVFiles(id).then(setCvFiles).catch(() => {});
    } catch (err) { showToast(err.message || 'Upload failed', 'error'); }
    setCvUploading(false);
  };

  const handleDeleteCV = async (fileId) => {
    if (!window.confirm('Delete this file?')) return;
    try {
      await api.deleteCVFile(fileId);
      showToast('File deleted');
      api.getCVFiles(id).then(setCvFiles).catch(() => {});
    } catch { showToast('Delete failed', 'error'); }
  };

  if (loading) return <div className="loading">Loading…</div>;
  if (!candidate) return <div className="loading">Candidate not found</div>;

  const benefits = Array.isArray(candidate.benefits) ? candidate.benefits.join(', ') : candidate.benefits || '—';
  const currentStageIdx = STAGE_ORDER.indexOf(candidate.stage);

  return (
    <>
      <div className="page-header">
        <div className="page-header-left">
          <h2>{candidate.name}</h2>
          <p>
            {candidate.current_company && <span>{candidate.current_company} · </span>}
            {candidate.email && <span style={{ color: 'var(--accent)' }}>{candidate.email}</span>}
            {candidate.linkedin_url && (
              <span> · <a href={candidate.linkedin_url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent-purple)' }}>LinkedIn ↗</a></span>
            )}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className={`stage-badge stage-${candidate.stage}`} style={{ fontSize: 12, padding: '5px 12px' }}>{candidate.stage}</span>
          <button className="btn btn-ghost" onClick={() => navigate(`/candidates/${id}/edit`)}>Edit</button>
          <button className="btn btn-danger btn-sm" onClick={handleDelete}>Delete</button>
        </div>
      </div>

      <div className="page-body">
        {/* Stage Tracker */}
        <div className="card mb-6" style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.8px', color: 'var(--text-muted)', marginBottom: 12, fontWeight: 700 }}>Pipeline Stage</div>
          <div className="stage-timeline">
            {STAGE_ORDER.map((stage, i) => {
              const isPast = currentStageIdx > i && candidate.stage !== 'Rejected' && candidate.stage !== 'Withdrawn';
              const isCurrent = candidate.stage === stage;
              return (
                <div className="stage-step" key={stage}>
                  {i > 0 && <div className="stage-connector" style={{ background: isPast ? 'var(--accent-green)' : 'var(--border)' }} />}
                  <button
                    className={`stage-step-btn ${isCurrent ? 'current' : ''} ${isPast ? 'past' : ''}`}
                    onClick={() => handleStageClick(stage)}
                    title={`Move to ${stage}`}
                  >
                    <div className="stage-step-dot" />
                    <div className="stage-step-label">{stage}</div>
                  </button>
                </div>
              );
            })}
            <div className="stage-connector" />
            <button
              className={`stage-step-btn ${candidate.stage === 'Rejected' ? 'rejected' : ''}`}
              onClick={() => handleStageClick('Rejected')}
              title="Mark as Rejected"
            >
              <div className="stage-step-dot" />
              <div className="stage-step-label">Rejected</div>
            </button>
            <div className="stage-connector" />
            <button
              className={`stage-step-btn ${candidate.stage === 'Withdrawn' ? 'rejected' : ''}`}
              onClick={() => handleStageClick('Withdrawn')}
              title="Mark as Withdrawn"
            >
              <div className="stage-step-dot" />
              <div className="stage-step-label">Withdrawn</div>
            </button>
          </div>

          {/* Stage change input */}
          {showStageInput && (
            <div style={{ marginTop: 16, padding: 16, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8 }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
                Moving to <strong style={{ color: 'var(--text)' }}>{pendingStage}</strong> — add a note (optional)
              </div>
              <input
                className="form-input"
                placeholder="Reason or notes for this stage change…"
                value={stageNote}
                onChange={e => setStageNote(e.target.value)}
                style={{ marginBottom: 8 }}
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary btn-sm" onClick={confirmStage}>Confirm</button>
                <button className="btn btn-ghost btn-sm" onClick={() => { setShowStageInput(false); setPendingStage(null); }}>Cancel</button>
              </div>
            </div>
          )}
        </div>

        {/* Two column layout */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: 20 }}>
          {/* Left: Candidate profile */}
          <div>
            {/* Personal */}
            <div className="card mb-6">
              <div className="form-section-title" style={{ marginBottom: 16 }}>Personal Information</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                <InfoRow label="Gender" value={candidate.gender} />
                <InfoRow label="Race" value={candidate.race} />
                <InfoRow label="Province" value={candidate.location} />
                <InfoRow label="Willing to Relocate" value={candidate.willing_to_relocate} />
              </div>
            </div>

            {/* Education & Experience */}
            <div className="card mb-6">
              <div className="form-section-title" style={{ marginBottom: 16 }}>Education & Experience</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                <InfoRow label="Highest Education" value={candidate.education} />
                <InfoRow label="Years of Experience" value={candidate.years_experience} />
              </div>
            </div>

            {/* Employment */}
            <div className="card mb-6">
              <div className="form-section-title" style={{ marginBottom: 16 }}>Employment</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                <InfoRow label="Current Company" value={candidate.current_company} />
                <InfoRow label="Notice Period" value={candidate.notice_period} />
                <InfoRow label="Reason for Leaving & Motivation" value={candidate.reason_for_leaving} wide />
              </div>
            </div>

            {/* Compensation */}
            <div className="card mb-6">
              <div className="form-section-title" style={{ marginBottom: 16 }}>Compensation</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                <InfoRow label="Current Annual Salary" value={fmt(candidate.current_salary)} />
                <InfoRow label="Salary Expectation" value={fmt(candidate.salary_expectation)} />
                <InfoRow label="Current Benefits" value={benefits} wide />
              </div>
            </div>

            {/* Role */}
            <div className="card mb-6">
              <div className="form-section-title" style={{ marginBottom: 16 }}>Role Information</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                <InfoRow label="Business Unit" value={candidate.business_unit} />
                <InfoRow label="Source" value={candidate.source} />
                <InfoRow label="Roles Considered" value={candidate.roles_considered} wide />
                {candidate.source === 'Agency' && <InfoRow label="Agency" value={candidate.agency_name} />}
                {candidate.source === 'Other' && <InfoRow label="Source Detail" value={candidate.source_other} />}
              </div>
            </div>

            {/* Internal */}
            <div className="card mb-6">
              <div className="form-section-title" style={{ marginBottom: 16 }}>Internal</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                <InfoRow label="TAS" value={candidate.tas} />
                <InfoRow label="TSS" value={candidate.tss} />
                {candidate.general_notes && <InfoRow label="General Notes" value={candidate.general_notes} wide />}
              </div>
            </div>

            {/* Custom values */}
            {candidate.customValues?.length > 0 && (
              <div className="card mb-6">
                <div className="form-section-title" style={{ marginBottom: 16 }}>Additional Fields</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                  {candidate.customValues.map(cv => (
                    <InfoRow key={cv.field_key} label={cv.field_key.replace(/_\d+$/, '').replace(/_/g, ' ')} value={cv.value} />
                  ))}
                </div>
              </div>
            )}

            {/* Stage history */}
            {candidate.stageHistory?.length > 0 && (
              <div className="card">
                <div className="form-section-title" style={{ marginBottom: 14 }}>Stage History</div>
                {candidate.stageHistory.map((h, i) => (
                  <div key={h.id} style={{ display: 'flex', gap: 12, marginBottom: 10, paddingBottom: 10, borderBottom: i < candidate.stageHistory.length - 1 ? '1px solid var(--border)' : 'none' }}>
                    <div style={{ marginTop: 2 }}>
                      <span className={`stage-badge stage-${h.stage}`}>{h.stage}</span>
                    </div>
                    <div style={{ flex: 1 }}>
                      {h.note && <div style={{ fontSize: 13, color: 'var(--text)', marginBottom: 2 }}>{h.note}</div>}
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{fmtDate(h.changed_at)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Notes panel */}
          <div>
            <div className="card" style={{ position: 'sticky', top: 80 }}>
              <div className="form-section-title" style={{ marginBottom: 14 }}>
                Screening Notes
                <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-body)', textTransform: 'none', letterSpacing: 0, fontWeight: 400 }}>
                  {candidate.notes?.length || 0} note{(candidate.notes?.length || 0) !== 1 ? 's' : ''}
                </span>
              </div>

              {/* Add note */}
              <div style={{ marginBottom: 16 }}>
                <textarea
                  className="form-textarea"
                  style={{ minHeight: 80, marginBottom: 8 }}
                  placeholder="Add a screening note or observation…"
                  value={noteText}
                  onChange={e => setNoteText(e.target.value)}
                />
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input
                    className="form-input"
                    style={{ flex: 1 }}
                    value={noteAuthor}
                    onChange={e => setNoteAuthor(e.target.value)}
                    placeholder="Your name"
                  />
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={handleAddNote}
                    disabled={addingNote || !noteText.trim()}
                  >
                    {addingNote ? '…' : 'Add Note'}
                  </button>
                </div>
              </div>

              <div className="divider" style={{ margin: '12px 0' }} />

              {/* Notes list */}
              {(candidate.notes?.length || 0) === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: 13, textAlign: 'center', padding: '16px 0' }}>No notes yet</div>
              ) : (
                <div style={{ maxHeight: 500, overflowY: 'auto' }}>
                  {candidate.notes.map(note => (
                    <div key={note.id} className="note-item">
                      <div className="note-text">{note.note}</div>
                      <div className="note-meta" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>by {note.created_by} · {fmtDateOnly(note.created_at)}</span>
                        <button
                          style={{ background: 'none', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', fontSize: 14, padding: '0 2px' }}
                          onClick={() => handleDeleteNote(note.id)}
                          title="Delete note"
                        >×</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* CV Attachments */}
            <div className="card" style={{ marginTop: 16 }}>
              <div className="form-section-title" style={{ marginBottom: 14 }}>
                Attached CVs
                <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-body)', textTransform: 'none', letterSpacing: 0, fontWeight: 400 }}>
                  {cvFiles.length} file{cvFiles.length !== 1 ? 's' : ''}
                </span>
              </div>
              <label style={{
                display: 'block', border: '2px dashed var(--border)', borderRadius: 8,
                padding: '16px', textAlign: 'center', cursor: 'pointer',
                marginBottom: 12, background: 'var(--surface)', transition: 'all 0.15s',
                color: 'var(--text-muted)', fontSize: 13
              }}>
                <input type="file" accept=".pdf,.docx,.doc" style={{ display: 'none' }}
                  onChange={e => handleCVAttach(e.target.files[0])} />
                {cvUploading ? '⏳ Uploading…' : '+ Attach PDF or Word CV'}
              </label>
              {cvFiles.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--text-dim)', textAlign: 'center', padding: '8px 0' }}>No CVs attached yet</div>
              ) : (
                cvFiles.map(f => (
                  <div key={f.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                    <span style={{ fontSize: 18 }}>{f.filename.endsWith('.pdf') ? '📄' : '📝'}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.filename}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{new Date(f.uploaded_at).toLocaleDateString('en-ZA')}</div>
                    </div>
                    <a href={api.downloadURL(f.id)} download={f.filename} className="btn btn-ghost btn-sm" style={{ fontSize: 11 }}>Download</a>
                    <button onClick={() => handleDeleteCV(f.id)} style={{ background: 'none', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', fontSize: 16 }}>×</button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
