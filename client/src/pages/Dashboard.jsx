import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie, Legend
} from 'recharts';

const STAGE_COLORS = {
  Screened: '#38bdf8',
  Shortlisted: '#a78bfa',
  Interviewed: '#fbbf24',
  Offer: '#fb923c',
  Hired: '#34d399',
  Rejected: '#f87171',
  Withdrawn: '#64748b',
};

const fmt = (n) => n ? `R ${Number(n).toLocaleString()}` : '—';
const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload?.length) {
    return (
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 6, padding: '8px 12px', fontSize: 12 }}>
        <p style={{ color: 'var(--text-muted)', marginBottom: 4 }}>{label}</p>
        <p style={{ color: 'var(--text)', fontWeight: 600 }}>{payload[0].value} candidates</p>
      </div>
    );
  }
  return null;
};

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.getSummary().then(d => { setData(d); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading">Loading dashboard…</div>;
  if (!data) return <div className="loading">Failed to load data</div>;

  const stageData = data.byStage || [];
  const buData = (data.byBusinessUnit || []).filter(b => b.business_unit);

  return (
    <>
      <div className="page-header">
        <div className="page-header-left">
          <h2>Dashboard</h2>
          <p>Your recruitment pipeline at a glance</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/candidates/new')}>
          + New Screening
        </button>
      </div>

      <div className="page-body">
        {/* Stats */}
        <div className="stats-grid">
          <div className="stat-card" style={{ '--accent-color': 'var(--accent)' }}>
            <div className="stat-label">Total Candidates</div>
            <div className="stat-value">{data.total || 0}</div>
            <div className="stat-sub">All time screenings</div>
          </div>
          <div className="stat-card" style={{ '--accent-color': 'var(--accent-purple)' }}>
            <div className="stat-label">This Week</div>
            <div className="stat-value">{data.thisWeek || 0}</div>
            <div className="stat-sub">New screenings (7 days)</div>
          </div>
          <div className="stat-card" style={{ '--accent-color': 'var(--accent-amber)' }}>
            <div className="stat-label">Active Pipeline</div>
            <div className="stat-value">{data.activeInPipeline || 0}</div>
            <div className="stat-sub">In progress (not closed)</div>
          </div>
          <div className="stat-card" style={{ '--accent-color': 'var(--accent-green)' }}>
            <div className="stat-label">Avg Salary Expectation</div>
            <div className="stat-value" style={{ fontSize: 22 }}>{data.avgSalaryExpectation ? `R ${Math.round(data.avgSalaryExpectation / 1000)}k` : '—'}</div>
            <div className="stat-sub">Annual (where captured)</div>
          </div>
        </div>

        {/* Charts row */}
        <div className="charts-grid">
          {/* Stage Distribution */}
          <div className="chart-card">
            <div className="chart-title">Pipeline Stage Distribution</div>
            {stageData.length === 0 ? (
              <div className="empty-state" style={{ padding: '30px 0' }}>
                <p>No candidates yet</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={stageData} barSize={28}>
                  <XAxis dataKey="stage" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {stageData.map((entry) => (
                      <Cell key={entry.stage} fill={STAGE_COLORS[entry.stage] || '#38bdf8'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Business Unit */}
          <div className="chart-card">
            <div className="chart-title">By Business Unit</div>
            {buData.length === 0 ? (
              <div className="empty-state" style={{ padding: '30px 0' }}>
                <p>No data yet</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={buData}
                    dataKey="count"
                    nameKey="business_unit"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    innerRadius={40}
                    paddingAngle={3}
                  >
                    {buData.map((entry, i) => (
                      <Cell key={i} fill={Object.values(STAGE_COLORS)[i % 7]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v, n) => [v, n]}
                    contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 6, fontSize: 12 }}
                    labelStyle={{ color: 'var(--text)' }}
                  />
                  <Legend
                    iconType="circle"
                    iconSize={8}
                    wrapperStyle={{ fontSize: 11, color: 'var(--text-muted)' }}
                    formatter={(v) => v}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Recent screenings */}
        <div className="card" style={{ padding: 0 }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontFamily: 'var(--font-heading)', fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.7px', color: 'var(--text-muted)' }}>
              Recent Screenings
            </span>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/candidates')}>View All →</button>
          </div>

          {(data.recentScreenings || []).length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">⊞</div>
              <h3>No candidates yet</h3>
              <p>Start by completing a new screening</p>
              <button className="btn btn-primary mt-4" onClick={() => navigate('/candidates/new')}>+ New Screening</button>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Candidate</th>
                    <th>Company</th>
                    <th>Role(s)</th>
                    <th>Business Unit</th>
                    <th>Stage</th>
                    <th>Screened</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.recentScreenings || []).map(c => (
                    <tr key={c.id} onClick={() => navigate(`/candidates/${c.id}`)}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{c.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{c.email}</div>
                      </td>
                      <td className="text-muted">{c.current_company || '—'}</td>
                      <td style={{ maxWidth: 160 }} className="truncate text-muted">{c.roles_considered || '—'}</td>
                      <td>
                        {c.business_unit ? (
                          <span className="badge" style={{ background: 'var(--accent-dim)', color: 'var(--accent)' }}>{c.business_unit}</span>
                        ) : '—'}
                      </td>
                      <td><span className={`stage-badge stage-${c.stage}`}>{c.stage}</span></td>
                      <td className="text-muted" style={{ fontSize: 12 }}>{fmtDate(c.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
