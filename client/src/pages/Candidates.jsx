import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';

const STAGES = ['All', 'Screened', 'Shortlisted', 'Interviewed', 'Offer', 'Hired', 'Rejected', 'Withdrawn'];
const BUS = ['All', 'HR', 'Risk', 'Finance', 'Credit', 'Engineering', 'PLM', 'Data'];
const PROVINCES = ['All', 'Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo', 'Mpumalanga', 'Northern Cape', 'North West', 'Western Cape'];

const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const fmtSalary = (n) => n ? `R ${Number(n).toLocaleString()}` : '—';

export default function Candidates() {
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('All');
  const [buFilter, setBuFilter] = useState('All');
  const [locationFilter, setLocationFilter] = useState('All');
  const navigate = useNavigate();

  const load = useCallback(() => {
    setLoading(true);
    const params = {};
    if (search) params.search = search;
    if (stageFilter !== 'All') params.stage = stageFilter;
    if (buFilter !== 'All') params.business_unit = buFilter;
    if (locationFilter !== 'All') params.location = locationFilter;
    api.getCandidates(params).then(d => { setCandidates(d); setLoading(false); }).catch(() => setLoading(false));
  }, [search, stageFilter, buFilter, locationFilter]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (!window.confirm('Delete this candidate permanently?')) return;
    await api.deleteCandidate(id);
    load();
  };

  return (
    <>
      <div className="page-header">
        <div className="page-header-left">
          <h2>Candidates</h2>
          <p>{candidates.length} {candidates.length === 1 ? 'candidate' : 'candidates'} found</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/candidates/new')}>
          + New Screening
        </button>
      </div>

      <div className="page-body">
        {/* Filters */}
        <div className="filter-bar">
          <input
            className="search-input"
            placeholder="Search name, email, company, role…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <select className="filter-select" value={stageFilter} onChange={e => setStageFilter(e.target.value)}>
            {STAGES.map(s => <option key={s} value={s}>{s === 'All' ? 'All Stages' : s}</option>)}
          </select>
          <select className="filter-select" value={buFilter} onChange={e => setBuFilter(e.target.value)}>
            {BUS.map(b => <option key={b} value={b}>{b === 'All' ? 'All Business Units' : b}</option>)}
          </select>
          <select className="filter-select" value={locationFilter} onChange={e => setLocationFilter(e.target.value)}>
            {PROVINCES.map(p => <option key={p} value={p}>{p === 'All' ? 'All Provinces' : p}</option>)}
          </select>
        </div>

        {loading ? (
          <div className="loading">Loading candidates…</div>
        ) : candidates.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">⊞</div>
            <h3>No candidates found</h3>
            <p>Try adjusting your filters or add a new screening</p>
            <button className="btn btn-primary mt-4" onClick={() => navigate('/candidates/new')}>+ New Screening</button>
          </div>
        ) : (
          <div className="card" style={{ padding: 0 }}>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Candidate</th>
                    <th>Location</th>
                    <th>Current Company</th>
                    <th>Role(s) Considered</th>
                    <th>Business Unit</th>
                    <th>Experience</th>
                    <th>Salary Expect.</th>
                    <th>Notice</th>
                    <th>Stage</th>
                    <th>Screened</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {candidates.map(c => (
                    <tr key={c.id} onClick={() => navigate(`/candidates/${c.id}`)}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{c.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.email}</div>
                      </td>
                      <td className="text-muted">{c.location || '—'}</td>
                      <td className="text-muted">{c.current_company || '—'}</td>
                      <td style={{ maxWidth: 180 }}>
                        <div className="truncate text-muted">{c.roles_considered || '—'}</div>
                      </td>
                      <td>
                        {c.business_unit ? (
                          <span className="badge" style={{ background: 'var(--accent-dim)', color: 'var(--accent)' }}>{c.business_unit}</span>
                        ) : '—'}
                      </td>
                      <td className="text-muted">{c.years_experience || '—'}</td>
                      <td style={{ fontWeight: 600, color: 'var(--accent-green)' }}>{fmtSalary(c.salary_expectation)}</td>
                      <td className="text-muted" style={{ fontSize: 12 }}>{c.notice_period || '—'}</td>
                      <td><span className={`stage-badge stage-${c.stage}`}>{c.stage}</span></td>
                      <td className="text-muted" style={{ fontSize: 12 }}>{fmtDate(c.created_at)}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }} onClick={e => e.stopPropagation()}>
                          <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/candidates/${c.id}/edit`)}>Edit</button>
                          <button className="btn btn-danger btn-sm" onClick={e => handleDelete(e, c.id)}>×</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
