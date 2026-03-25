import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useToast } from '../App';

const FIELD_LABELS = {
  name: 'Candidate Name', email: 'Email', linkedin_url: 'LinkedIn URL',
  gender: 'Gender', race: 'Race', location: 'Province',
  willing_to_relocate: 'Willing to Relocate', education: 'Education',
  years_experience: 'Years of Experience', current_company: 'Current Company',
  reason_for_leaving: 'Reason for Leaving', notice_period: 'Notice Period',
  current_salary: 'Current Salary', benefits: 'Benefits',
  salary_expectation: 'Salary Expectation', business_unit: 'Business Unit',
  roles_considered: 'Roles Considered', general_notes: 'Notes',
  tas: 'TAS', tss: 'TSS', source: 'Source', source_other: 'Source (Other)',
  agency_name: 'Agency Name', stage: 'Stage',
};

function StepBadge({ n, active, done }) {
  return (
    <div style={{
      width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 12, fontWeight: 700, flexShrink: 0,
      background: done ? 'var(--accent-green)' : active ? 'var(--accent)' : 'var(--card)',
      color: done || active ? '#000' : 'var(--text-muted)',
      border: `1px solid ${done ? 'var(--accent-green)' : active ? 'var(--accent)' : 'var(--border)'}`,
    }}>
      {done ? '✓' : n}
    </div>
  );
}

export default function Import() {
  const navigate = useNavigate();
  const showToast = useToast();
  const fileRef = useRef(null);

  const [step, setStep] = useState(1);
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);

  const isXLSX = (f) => f?.name.match(/\.xlsx?$/i);
  const isCSV = (f) => f?.name.match(/\.csv$/i);

  const loadFile = (f) => {
    if (!f) return;
    if (!isCSV(f) && !isXLSX(f)) { showToast('Only .csv, .xlsx, or .xls files are accepted', 'error'); return; }
    setFile(f);
  };

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    loadFile(e.dataTransfer.files[0]);
  }, []);

  const handlePreview = async () => {
    if (!file) { showToast('No file selected', 'error'); return; }
    try {
      const fd = new FormData();
      fd.append('file', file);
      const data = await api.previewImport(fd);
      setPreview(data);
      setStep(2);
    } catch (err) {
      showToast(err.message || 'Failed to parse file', 'error');
    }
  };

  const handleImport = async () => {
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const data = await api.runImport(fd);
      setResult(data);
      setStep(3);
      showToast(`Imported ${data.imported} candidate${data.imported !== 1 ? 's' : ''}`);
    } catch (err) {
      showToast(err.message || 'Import failed', 'error');
    }
    setImporting(false);
  };

  const reset = () => { setStep(1); setFile(null); setPreview(null); setResult(null); };

  return (
    <>
      <div className="page-header">
        <div className="page-header-left">
          <h2>Import Historical Data</h2>
          <p>Upload a CSV or Excel file to bulk-import candidates</p>
        </div>
        <button className="btn btn-ghost" onClick={() => navigate('/candidates')}>← Back to Candidates</button>
      </div>

      <div className="page-body" style={{ maxWidth: 860 }}>
        {/* Steps */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 0, marginBottom: 32 }}>
          {[['1', 'Upload File'], ['2', 'Preview & Map'], ['3', 'Done']].map(([n, label], i) => (
            <div key={n} style={{ display: 'flex', alignItems: 'center' }}>
              {i > 0 && <div style={{ width: 48, height: 1, background: step > i ? 'var(--accent-green)' : 'var(--border)', margin: '0 8px' }} />}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <StepBadge n={n} active={step === i + 1} done={step > i + 1} />
                <span style={{ fontSize: 13, fontWeight: 500, color: step === i + 1 ? 'var(--text)' : 'var(--text-muted)' }}>{label}</span>
              </div>
            </div>
          ))}
        </div>

        {/* STEP 1 */}
        {step === 1 && (
          <>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileRef.current.click()}
              style={{
                border: `2px dashed ${dragging ? 'var(--accent)' : 'var(--border)'}`,
                borderRadius: 12, padding: '48px 32px', textAlign: 'center', cursor: 'pointer',
                background: dragging ? 'var(--accent-dim)' : 'var(--card)',
                transition: 'all 0.15s', marginBottom: 24,
              }}
            >
              <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" style={{ display: 'none' }} onChange={e => loadFile(e.target.files[0])} />
              <div style={{ fontSize: 36, marginBottom: 12, opacity: 0.6 }}>📂</div>
              {file ? (
                <>
                  <div style={{ fontWeight: 600, color: 'var(--accent)', marginBottom: 4 }}>{file.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {isXLSX(file) ? '📊 Excel file' : '📋 CSV file'} · Click to change
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontWeight: 600, color: 'var(--text)', marginBottom: 4 }}>Drop your file here, or click to browse</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Supports .csv, .xlsx, and .xls</div>
                </>
              )}
            </div>

            {/* Column reference */}
            <div className="card mb-6" style={{ padding: '16px 20px' }}>
              <div className="form-section-title" style={{ marginBottom: 12 }}>Recognised Column Names</div>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
                Column headers are matched automatically — casing and spacing are ignored. Unrecognised columns are skipped.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 6 }}>
                {Object.entries(FIELD_LABELS).map(([key, label]) => (
                  <div key={key} style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', gap: 5, alignItems: 'center' }}>
                    <span style={{ color: 'var(--accent-green)', fontSize: 9 }}>✓</span>
                    <span style={{ color: 'var(--text)', fontWeight: 500 }}>{label}</span>
                  </div>
                ))}
              </div>
            </div>

            <button className="btn btn-primary btn-lg" onClick={handlePreview} disabled={!file}>
              Preview Import →
            </button>
          </>
        )}

        {/* STEP 2 */}
        {step === 2 && preview && (
          <>
            <div className="stats-grid" style={{ marginBottom: 24 }}>
              <div className="stat-card" style={{ '--accent-color': 'var(--accent)' }}>
                <div className="stat-label">Rows to Import</div>
                <div className="stat-value">{preview.total_rows}</div>
              </div>
              <div className="stat-card" style={{ '--accent-color': 'var(--accent-green)' }}>
                <div className="stat-label">Columns Recognised</div>
                <div className="stat-value">{preview.mapped_headers.length}</div>
              </div>
              <div className="stat-card" style={{ '--accent-color': preview.unmapped_headers.length ? 'var(--accent-amber)' : 'var(--accent-green)' }}>
                <div className="stat-label">Columns Skipped</div>
                <div className="stat-value">{preview.unmapped_headers.length}</div>
                {preview.unmapped_headers.length > 0 && <div className="stat-sub">{preview.unmapped_headers.join(', ')}</div>}
              </div>
            </div>

            {/* Mapping */}
            <div className="card mb-6" style={{ padding: 0 }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
                <span className="chart-title" style={{ margin: 0 }}>Column Mapping</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Your Column</th><th>Maps To</th><th>Status</th></tr></thead>
                  <tbody>
                    {preview.headers.map((h, i) => {
                      const mapped = preview.mapped_fields[i];
                      return (
                        <tr key={h} style={{ cursor: 'default' }}>
                          <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{h}</td>
                          <td>{mapped ? (FIELD_LABELS[mapped] || mapped) : <span style={{ color: 'var(--text-dim)' }}>—</span>}</td>
                          <td>
                            {mapped
                              ? <span className="badge" style={{ background: 'var(--accent-green-dim)', color: 'var(--accent-green)' }}>✓ Mapped</span>
                              : <span className="badge" style={{ background: 'var(--accent-amber-dim)', color: 'var(--accent-amber)' }}>Skipped</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Data preview */}
            <div className="card mb-6" style={{ padding: 0 }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
                <span className="chart-title" style={{ margin: 0 }}>Data Preview — First {Math.min(5, preview.preview.length)} rows</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>{preview.headers.filter((_, i) => preview.mapped_fields[i]).map(h => <th key={h}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {preview.preview.map((row, ri) => (
                      <tr key={ri} style={{ cursor: 'default' }}>
                        {preview.headers.filter((_, i) => preview.mapped_fields[i]).map(h => (
                          <td key={h} style={{ fontSize: 12, maxWidth: 160 }} className="truncate">
                            {row[h]?.value || <span style={{ color: 'var(--text-dim)' }}>—</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-ghost btn-lg" onClick={() => setStep(1)}>← Back</button>
              <button className="btn btn-primary btn-lg" onClick={handleImport} disabled={importing}>
                {importing ? 'Importing…' : `Import ${preview.total_rows} Candidate${preview.total_rows !== 1 ? 's' : ''}`}
              </button>
            </div>
          </>
        )}

        {/* STEP 3 */}
        {step === 3 && result && (
          <div className="card" style={{ textAlign: 'center', padding: 48 }}>
            <div style={{ fontSize: 52, marginBottom: 16 }}>✅</div>
            <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: 24, fontWeight: 800, marginBottom: 8 }}>Import Complete</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: 28 }}>Your data has been loaded into TalentScreen.</p>

            <div style={{ display: 'inline-flex', gap: 32, marginBottom: 28, padding: '20px 32px', background: 'var(--surface)', borderRadius: 10, border: '1px solid var(--border)' }}>
              <div>
                <div style={{ fontFamily: 'var(--font-heading)', fontSize: 36, fontWeight: 800, color: 'var(--accent-green)' }}>{result.imported}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px' }}>Imported</div>
              </div>
              {result.skipped > 0 && (
                <div>
                  <div style={{ fontFamily: 'var(--font-heading)', fontSize: 36, fontWeight: 800, color: 'var(--accent-amber)' }}>{result.skipped}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px' }}>Skipped</div>
                </div>
              )}
            </div>

            {result.errors?.length > 0 && (
              <div style={{ textAlign: 'left', marginBottom: 24, padding: 16, background: 'var(--accent-amber-dim)', border: '1px solid rgba(251,191,36,0.2)', borderRadius: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-amber)', marginBottom: 8 }}>Skipped rows:</div>
                {result.errors.map((e, i) => <div key={i} style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>· {e}</div>)}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button className="btn btn-ghost btn-lg" onClick={reset}>Import Another File</button>
              <button className="btn btn-primary btn-lg" onClick={() => navigate('/candidates')}>View Candidates →</button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
