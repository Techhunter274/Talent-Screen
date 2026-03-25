import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useToast } from '../App';

const GENDER_OPTS = ['Male', 'Female', 'Non-Binary', 'Prefer not to say'];
const RACE_OPTS = ['African', 'Coloured', 'Indian', 'White'];
const PROVINCE_OPTS = ['Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo', 'Mpumalanga', 'Northern Cape', 'North West', 'Western Cape'];
const RELOCATE_OPTS = ['Yes', 'No', 'Not Applicable'];
const EDUCATION_OPTS = ['High School', 'Diploma', 'Advanced Diploma', 'Postgraduate Diploma', "Bachelor's Degree", 'Btech Degree', 'Honours Degree', "Master's Degree", 'Doctorate', 'Other'];
const EXPERIENCE_OPTS = ['0-1 year', '1-2 years', '2-3 years', '3-4 years', '4-5 years', '5-6 years', '6-7 years', '7-8 years', '8-9 years', '9-10 years', '10+ years'];
const NOTICE_OPTS = ['Immediately Available', '2 Weeks', '30 Days', '1 Calendar Month', '2 Months'];
const BENEFITS_OPTS = ['Medical Aid', 'Pension', 'Group Life Cover', 'None of the above', 'Other'];
const BU_OPTS = ['HR', 'Risk', 'Finance', 'Credit', 'Engineering', 'PLM', 'Data'];
const SOURCE_OPTS = ['LinkedIn', 'Job Board (Success factors)', 'Referral', 'Agency', 'Pnet Partner', 'Other'];

function RadioGroup({ options, value, onChange, name }) {
  return (
    <div className="radio-group">
      {options.map(opt => (
        <label key={opt} className={`radio-option ${value === opt ? 'selected' : ''}`}>
          <input type="radio" name={name} value={opt} checked={value === opt} onChange={() => onChange(opt)} />
          {opt}
        </label>
      ))}
    </div>
  );
}

function CheckGroup({ options, value = [], onChange }) {
  const toggle = (opt) => {
    const next = value.includes(opt) ? value.filter(v => v !== opt) : [...value, opt];
    onChange(next);
  };
  return (
    <div className="checkbox-group">
      {options.map(opt => (
        <label key={opt} className={`checkbox-option ${value.includes(opt) ? 'selected' : ''}`}>
          <input type="checkbox" checked={value.includes(opt)} onChange={() => toggle(opt)} />
          {opt}
        </label>
      ))}
    </div>
  );
}

const BLANK = {
  name: '', email: '', linkedin_url: '', gender: '', race: '', location: '',
  willing_to_relocate: '', education: '', years_experience: '', current_company: '',
  reason_for_leaving: '', notice_period: '', current_salary: '', benefits: [],
  salary_expectation: '', business_unit: '', roles_considered: '', general_notes: '',
  tas: '', tss: '', source: '', source_other: '', agency_name: ''
};

export default function CandidateForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const showToast = useToast();
  const dropRef = useRef(null);

  const [form, setForm] = useState({ ...BLANK });
  const [customFields, setCustomFields] = useState({});
  const [customDefs, setCustomDefs] = useState([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [cvFile, setCvFile] = useState(null);
  const [cvParsing, setCvParsing] = useState(false);
  const [cvDragging, setCvDragging] = useState(false);
  const [cvParseError, setCvParseError] = useState('');

  useEffect(() => {
    api.getFields().then(f => setCustomDefs(f)).catch(() => {});
    if (isEdit) {
      api.getCandidate(id).then(c => {
        const { notes, stageHistory, customValues, ...rest } = c;
        if (!rest.benefits) rest.benefits = [];
        else if (!Array.isArray(rest.benefits)) rest.benefits = [rest.benefits];
        setForm({ ...BLANK, ...rest });
        const cv = {};
        (customValues || []).forEach(v => { cv[v.field_key] = v.value; });
        setCustomFields(cv);
        setLoading(false);
      }).catch(() => setLoading(false));
    }
  }, [id, isEdit]);

  const set = (field) => (val) => setForm(prev => ({ ...prev, [field]: val }));
  const setInput = (field) => (e) => set(field)(e.target.value);

  const handleCVFile = async (file) => {
    if (!file) return;
    const ok = file.name.match(/\.(pdf|docx|doc)$/i);
    if (!ok) { showToast('Only PDF and Word files are supported', 'error'); return; }
    setCvFile(file);
    setCvParseError('');
    setCvParsing(true);
    showToast('Parsing CV with AI…');
    try {
      const fd = new FormData();
      fd.append('cv', file);
      const result = await api.parseCV(fd);
      if (result.parsed?.error) {
        setCvParseError(result.parsed.error);
        showToast('CV uploaded but AI parsing unavailable', 'error');
      } else {
        const p = result.parsed;
        setForm(prev => ({
          ...prev,
          name: p.name || prev.name,
          email: p.email || prev.email,
          linkedin_url: p.linkedin_url || prev.linkedin_url,
          location: p.location || prev.location,
          current_company: p.current_company || prev.current_company,
          years_experience: p.years_experience || prev.years_experience,
          education: p.education || prev.education,
          roles_considered: p.roles_considered || prev.roles_considered,
          general_notes: p.general_notes || prev.general_notes,
        }));
        showToast('✓ CV parsed — form populated! Review and complete the remaining fields.');
      }
    } catch (err) {
      setCvParseError(err.message);
      showToast('CV parse failed: ' + err.message, 'error');
    }
    setCvParsing(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setCvDragging(false);
    handleCVFile(e.dataTransfer.files[0]);
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!form.name.trim()) { showToast('Candidate name is required', 'error'); return; }
    setSaving(true);
    try {
      const payload = { ...form, customFields };
      let candidateId = id;
      if (isEdit) {
        await api.updateCandidate(id, payload);
        showToast('Candidate updated successfully');
      } else {
        const result = await api.createCandidate(payload);
        candidateId = result.id;
        showToast('Candidate screened successfully');
      }
      // Attach CV if one was dropped
      if (cvFile && candidateId) {
        try {
          const fd = new FormData();
          fd.append('cv', cvFile);
          await api.attachCV(candidateId, fd);
        } catch { /* non-fatal */ }
      }
      navigate(`/candidates/${candidateId}`);
    } catch (err) {
      showToast(err.message || 'Failed to save', 'error');
    }
    setSaving(false);
  };

  if (loading) return <div className="loading">Loading…</div>;

  return (
    <>
      <div className="page-header">
        <div className="page-header-left">
          <h2>{isEdit ? 'Edit Screening' : 'New Candidate Screening'}</h2>
          <p>{isEdit ? `Updating ${form.name}` : 'Drop a CV to auto-fill, or complete the form manually'}</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-ghost" onClick={() => navigate(-1)}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSubmit} disabled={saving}>
            {saving ? 'Saving…' : (isEdit ? 'Update Candidate' : 'Save Screening')}
          </button>
        </div>
      </div>

      <div className="page-body">
        <form onSubmit={handleSubmit} style={{ maxWidth: 900 }}>

          {/* CV DROP ZONE */}
          <div
            ref={dropRef}
            onDragOver={(e) => { e.preventDefault(); setCvDragging(true); }}
            onDragLeave={() => setCvDragging(false)}
            onDrop={handleDrop}
            style={{
              border: `2px dashed ${cvDragging ? 'var(--accent)' : cvFile ? 'var(--accent-green)' : 'var(--border)'}`,
              borderRadius: 12,
              padding: '28px 24px',
              textAlign: 'center',
              background: cvDragging ? 'var(--accent-dim)' : cvFile ? 'var(--accent-green-dim)' : 'var(--card)',
              transition: 'all 0.15s',
              marginBottom: 28,
              cursor: 'pointer',
            }}
            onClick={() => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.pdf,.docx,.doc'; inp.onchange = e => handleCVFile(e.target.files[0]); inp.click(); }}
          >
            {cvParsing ? (
              <div>
                <div style={{ fontSize: 28, marginBottom: 8 }}>⏳</div>
                <div style={{ fontWeight: 600, color: 'var(--accent)' }}>AI is reading the CV…</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>Extracting candidate details</div>
              </div>
            ) : cvFile ? (
              <div>
                <div style={{ fontSize: 28, marginBottom: 8 }}>✅</div>
                <div style={{ fontWeight: 600, color: 'var(--accent-green)' }}>{cvFile.name}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                  {cvParseError ? <span style={{ color: 'var(--accent-amber)' }}>{cvParseError}</span> : 'Form populated from CV — review and complete below'}
                </div>
              </div>
            ) : (
              <div>
                <div style={{ fontSize: 28, marginBottom: 8 }}>📄</div>
                <div style={{ fontWeight: 600, color: 'var(--text)' }}>Drop CV here to auto-fill the form</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>PDF or Word (.pdf, .docx) · Click to browse · Powered by AI</div>
              </div>
            )}
          </div>

          {/* ① Personal Information */}
          <div className="form-section">
            <div className="form-section-title">① Personal Information</div>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label required">Candidate Name</label>
                <input className="form-input" value={form.name} onChange={setInput('name')} placeholder="Full name" />
              </div>
              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input className="form-input" type="email" value={form.email} onChange={setInput('email')} placeholder="candidate@email.com" />
              </div>
              <div className="form-group col-span-2">
                <label className="form-label">LinkedIn URL</label>
                <input className="form-input" value={form.linkedin_url} onChange={setInput('linkedin_url')} placeholder="https://linkedin.com/in/username" />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Gender</label>
              <RadioGroup options={GENDER_OPTS} value={form.gender} onChange={set('gender')} name="gender" />
            </div>
          </div>

          {/* ② Demographics */}
          <div className="form-section">
            <div className="form-section-title">② Demographics & Location</div>
            <div className="form-group">
              <label className="form-label required">Race</label>
              <RadioGroup options={RACE_OPTS} value={form.race} onChange={set('race')} name="race" />
            </div>
            <div className="form-group">
              <label className="form-label required">Current Province</label>
              <RadioGroup options={PROVINCE_OPTS} value={form.location} onChange={set('location')} name="location" />
            </div>
            <div className="form-group">
              <label className="form-label required">Willing to Relocate</label>
              <RadioGroup options={RELOCATE_OPTS} value={form.willing_to_relocate} onChange={set('willing_to_relocate')} name="relocate" />
            </div>
          </div>

          {/* ③ Education */}
          <div className="form-section">
            <div className="form-section-title">③ Education & Experience</div>
            <div className="form-group">
              <label className="form-label required">Highest Level of Education</label>
              <RadioGroup options={EDUCATION_OPTS} value={form.education} onChange={set('education')} name="education" />
            </div>
            <div className="form-group">
              <label className="form-label required">Years of Professional Experience</label>
              <RadioGroup options={EXPERIENCE_OPTS} value={form.years_experience} onChange={set('years_experience')} name="experience" />
            </div>
          </div>

          {/* ④ Employment */}
          <div className="form-section">
            <div className="form-section-title">④ Current Employment</div>
            <div className="form-group">
              <label className="form-label required">Current Company</label>
              <input className="form-input" value={form.current_company} onChange={setInput('current_company')} placeholder="Company name" />
            </div>
            <div className="form-group">
              <label className="form-label required">Reason for Leaving & Motivation</label>
              <textarea className="form-textarea" style={{ minHeight: 100 }} value={form.reason_for_leaving} onChange={setInput('reason_for_leaving')} placeholder="Explain reason for leaving and motivation…" />
            </div>
            <div className="form-group">
              <label className="form-label required">Notice Period</label>
              <RadioGroup options={NOTICE_OPTS} value={form.notice_period} onChange={set('notice_period')} name="notice" />
            </div>
          </div>

          {/* ⑤ Compensation */}
          <div className="form-section">
            <div className="form-section-title">⑤ Compensation</div>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label required">Current Annual Salary (R)</label>
                <input className="form-input" type="number" value={form.current_salary} onChange={setInput('current_salary')} placeholder="e.g. 480000" />
              </div>
              <div className="form-group">
                <label className="form-label required">Salary Expectation (R Annual)</label>
                <input className="form-input" type="number" value={form.salary_expectation} onChange={setInput('salary_expectation')} placeholder="e.g. 600000" />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label required">Current Benefits</label>
              <CheckGroup options={BENEFITS_OPTS} value={form.benefits} onChange={set('benefits')} />
            </div>
          </div>

          {/* ⑥ Role */}
          <div className="form-section">
            <div className="form-section-title">⑥ Role Information</div>
            <div className="form-group">
              <label className="form-label required">Business Unit</label>
              <RadioGroup options={BU_OPTS} value={form.business_unit} onChange={set('business_unit')} name="bu" />
            </div>
            <div className="form-group">
              <label className="form-label required">Role(s) Considered</label>
              <textarea className="form-textarea" value={form.roles_considered} onChange={setInput('roles_considered')} placeholder="Positions this candidate is being considered for…" />
            </div>
            <div className="form-group">
              <label className="form-label">General Notes</label>
              <textarea className="form-textarea" value={form.general_notes} onChange={setInput('general_notes')} placeholder="Additional comments or observations…" />
            </div>
          </div>

          {/* ⑦ Internal */}
          <div className="form-section">
            <div className="form-section-title">⑦ Internal Information</div>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">TAS</label>
                <input className="form-input" value={form.tas} onChange={setInput('tas')} placeholder="TAS reference" />
              </div>
              <div className="form-group">
                <label className="form-label">TSS</label>
                <input className="form-input" value={form.tss} onChange={setInput('tss')} placeholder="TSS reference" />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label required">Candidate Source</label>
              <RadioGroup options={SOURCE_OPTS} value={form.source} onChange={set('source')} name="source" />
            </div>
            {form.source === 'Other' && (
              <div className="form-group">
                <label className="form-label">Specify Other Source</label>
                <input className="form-input" value={form.source_other} onChange={setInput('source_other')} placeholder="Describe the source…" />
              </div>
            )}
            {form.source === 'Agency' && (
              <div className="form-group">
                <label className="form-label">Agency Name</label>
                <input className="form-input" value={form.agency_name} onChange={setInput('agency_name')} placeholder="Agency name" />
              </div>
            )}
          </div>

          {/* ⑧ Custom Fields */}
          {customDefs.length > 0 && (
            <div className="form-section">
              <div className="form-section-title">⑧ Additional Fields</div>
              {customDefs.map(field => (
                <div className="form-group" key={field.field_key}>
                  <label className={`form-label ${field.required ? 'required' : ''}`}>{field.field_label}</label>
                  {field.field_type === 'textarea' ? (
                    <textarea className="form-textarea" value={customFields[field.field_key] || ''} onChange={e => setCustomFields(prev => ({ ...prev, [field.field_key]: e.target.value }))} />
                  ) : field.field_type === 'select' && field.options?.length ? (
                    <RadioGroup options={field.options} value={customFields[field.field_key] || ''} onChange={v => setCustomFields(prev => ({ ...prev, [field.field_key]: v }))} name={field.field_key} />
                  ) : (
                    <input className="form-input" type={field.field_type === 'number' ? 'number' : 'text'} value={customFields[field.field_key] || ''} onChange={e => setCustomFields(prev => ({ ...prev, [field.field_key]: e.target.value }))} />
                  )}
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: 12, paddingTop: 8 }}>
            <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
              {saving ? 'Saving…' : (isEdit ? 'Update Candidate' : '✓ Save Screening')}
            </button>
            <button type="button" className="btn btn-ghost btn-lg" onClick={() => navigate(-1)}>Cancel</button>
          </div>
        </form>
      </div>
    </>
  );
}
