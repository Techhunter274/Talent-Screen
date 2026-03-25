import { useState, useEffect } from 'react';
import { api } from '../api';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie, Legend, FunnelChart, Funnel, LabelList,
  LineChart, Line, CartesianGrid
} from 'recharts';

const COLORS = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#fb923c', '#f87171', '#64748b', '#e879f9'];

const fmt = (n) => n ? `R ${Number(n).toLocaleString()}` : '—';
const fmtK = (n) => n >= 1000 ? `R ${(n / 1000).toFixed(0)}k` : `R ${n}`;

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 6, padding: '8px 12px', fontSize: 12 }}>
      {label && <p style={{ color: 'var(--text-muted)', marginBottom: 4 }}>{label}</p>}
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color || 'var(--text)', fontWeight: 600 }}>
          {p.name}: {typeof p.value === 'number' && p.name?.toLowerCase().includes('salary') ? fmtK(p.value) : p.value}
        </p>
      ))}
    </div>
  );
};

function StatRow({ label, value, sub, accent }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
      <div>
        <div style={{ fontSize: 13, color: 'var(--text)' }}>{label}</div>
        {sub && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{sub}</div>}
      </div>
      <div style={{ fontFamily: 'var(--font-heading)', fontSize: 16, fontWeight: 700, color: accent || 'var(--text)' }}>{value}</div>
    </div>
  );
}

function ChartCard({ title, children, style }) {
  return (
    <div className="chart-card" style={style}>
      <div className="chart-title">{title}</div>
      {children}
    </div>
  );
}

function EmptyChart() {
  return <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13 }}>No data yet</div>;
}

const TABS = ['Overview', 'Demographics', 'Compensation', 'Pipeline'];

export default function Reports() {
  const [tab, setTab] = useState('Overview');
  const [summary, setSummary] = useState(null);
  const [demo, setDemo] = useState(null);
  const [salary, setSalary] = useState(null);
  const [pipeline, setPipeline] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getSummary(),
      api.getDemographics(),
      api.getSalary(),
      api.getPipeline()
    ]).then(([s, d, sal, p]) => {
      setSummary(s);
      setDemo(d);
      setSalary(sal);
      setPipeline(p);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading">Loading reports…</div>;

  return (
    <>
      <div className="page-header">
        <div className="page-header-left">
          <h2>Reports & Analytics</h2>
          <p>Screening data, pipeline metrics, and demographic insights</p>
        </div>
      </div>

      {/* Tab bar */}
      <div style={{ padding: '0 32px', borderBottom: '1px solid var(--border)', background: 'var(--surface)', display: 'flex', gap: 4 }}>
        {TABS.map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              padding: '12px 16px',
              background: 'none',
              border: 'none',
              borderBottom: `2px solid ${tab === t ? 'var(--accent)' : 'transparent'}`,
              color: tab === t ? 'var(--accent)' : 'var(--text-muted)',
              fontFamily: 'var(--font-body)',
              fontSize: 13,
              fontWeight: tab === t ? 600 : 400,
              cursor: 'pointer',
              transition: 'all 0.15s',
              marginBottom: -1
            }}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="page-body">

        {/* ── OVERVIEW TAB ── */}
        {tab === 'Overview' && summary && (
          <>
            <div className="stats-grid">
              <div className="stat-card" style={{ '--accent-color': 'var(--accent)' }}>
                <div className="stat-label">Total Screened</div>
                <div className="stat-value">{summary.total}</div>
                <div className="stat-sub">All time</div>
              </div>
              <div className="stat-card" style={{ '--accent-color': 'var(--accent-purple)' }}>
                <div className="stat-label">This Week</div>
                <div className="stat-value">{summary.thisWeek}</div>
                <div className="stat-sub">New screenings</div>
              </div>
              <div className="stat-card" style={{ '--accent-color': 'var(--accent-amber)' }}>
                <div className="stat-label">Active Pipeline</div>
                <div className="stat-value">{summary.activeInPipeline}</div>
                <div className="stat-sub">Not yet closed</div>
              </div>
              <div className="stat-card" style={{ '--accent-color': 'var(--accent-green)' }}>
                <div className="stat-label">Avg Salary Expectation</div>
                <div className="stat-value" style={{ fontSize: 22 }}>
                  {summary.avgSalaryExpectation ? fmtK(summary.avgSalaryExpectation) : '—'}
                </div>
                <div className="stat-sub">Annual, where captured</div>
              </div>
            </div>

            <div className="charts-grid">
              <ChartCard title="Candidates by Stage">
                {summary.byStage?.length ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={summary.byStage} barSize={28}>
                      <XAxis dataKey="stage" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                      <Bar dataKey="count" name="Candidates" radius={[4, 4, 0, 0]}>
                        {summary.byStage.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : <EmptyChart />}
              </ChartCard>

              <ChartCard title="By Business Unit">
                {summary.byBusinessUnit?.length ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie data={summary.byBusinessUnit} dataKey="count" nameKey="business_unit" cx="50%" cy="50%" outerRadius={80} innerRadius={40} paddingAngle={3}>
                        {summary.byBusinessUnit.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 6, fontSize: 12 }} />
                      <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: 'var(--text-muted)' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <EmptyChart />}
              </ChartCard>
            </div>
          </>
        )}

        {/* ── DEMOGRAPHICS TAB ── */}
        {tab === 'Demographics' && demo && (
          <>
            <div className="charts-grid">
              <ChartCard title="Race Distribution">
                {demo.byRace?.length ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={demo.byRace} layout="vertical" barSize={18}>
                      <XAxis type="number" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <YAxis type="category" dataKey="race" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={70} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                      <Bar dataKey="count" name="Candidates" radius={[0, 4, 4, 0]}>
                        {demo.byRace.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : <EmptyChart />}
              </ChartCard>

              <ChartCard title="Gender Distribution">
                {demo.byGender?.length ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie data={demo.byGender} dataKey="count" nameKey="gender" cx="50%" cy="50%" outerRadius={80} innerRadius={40} paddingAngle={3}>
                        {demo.byGender.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 6, fontSize: 12 }} />
                      <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: 'var(--text-muted)' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <EmptyChart />}
              </ChartCard>

              <ChartCard title="Province / Location">
                {demo.byLocation?.length ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={demo.byLocation} layout="vertical" barSize={16}>
                      <XAxis type="number" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <YAxis type="category" dataKey="location" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} width={90} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                      <Bar dataKey="count" name="Candidates" fill="#38bdf8" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <EmptyChart />}
              </ChartCard>

              <ChartCard title="Education Level">
                {demo.byEducation?.length ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={demo.byEducation} layout="vertical" barSize={16}>
                      <XAxis type="number" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <YAxis type="category" dataKey="education" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} width={110} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                      <Bar dataKey="count" name="Candidates" fill="#a78bfa" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <EmptyChart />}
              </ChartCard>
            </div>

            {/* Experience breakdown */}
            <ChartCard title="Years of Experience Breakdown" style={{ marginTop: 0 }}>
              {demo.byExperience?.length ? (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={demo.byExperience} barSize={32}>
                    <XAxis dataKey="years_experience" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                    <Bar dataKey="count" name="Candidates" fill="#34d399" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <EmptyChart />}
            </ChartCard>
          </>
        )}

        {/* ── COMPENSATION TAB ── */}
        {tab === 'Compensation' && salary && (
          <>
            {/* Summary stats */}
            <div className="stats-grid" style={{ marginBottom: 24 }}>
              <div className="stat-card" style={{ '--accent-color': 'var(--accent-green)' }}>
                <div className="stat-label">Avg Current Salary</div>
                <div className="stat-value" style={{ fontSize: 22 }}>{salary.overall.avg_current ? fmtK(salary.overall.avg_current) : '—'}</div>
                <div className="stat-sub">Annual</div>
              </div>
              <div className="stat-card" style={{ '--accent-color': 'var(--accent)' }}>
                <div className="stat-label">Avg Salary Expectation</div>
                <div className="stat-value" style={{ fontSize: 22 }}>{salary.overall.avg_expected ? fmtK(salary.overall.avg_expected) : '—'}</div>
                <div className="stat-sub">Annual</div>
              </div>
              <div className="stat-card" style={{ '--accent-color': 'var(--accent-amber)' }}>
                <div className="stat-label">Min Expectation</div>
                <div className="stat-value" style={{ fontSize: 22 }}>{salary.overall.min_expected ? fmtK(salary.overall.min_expected) : '—'}</div>
                <div className="stat-sub">Lowest ask</div>
              </div>
              <div className="stat-card" style={{ '--accent-color': 'var(--accent-orange)' }}>
                <div className="stat-label">Max Expectation</div>
                <div className="stat-value" style={{ fontSize: 22 }}>{salary.overall.max_expected ? fmtK(salary.overall.max_expected) : '—'}</div>
                <div className="stat-sub">Highest ask</div>
              </div>
            </div>

            <div className="charts-grid">
              <ChartCard title="Avg Salary Expectation by Business Unit">
                {salary.byBusinessUnit?.length ? (
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={salary.byBusinessUnit} barSize={26}>
                      <XAxis dataKey="business_unit" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => `R${(v/1000).toFixed(0)}k`} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                      <Bar dataKey="avg_expected" name="Avg Salary Expectation" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="avg_current" name="Avg Current Salary" fill="#34d399" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <EmptyChart />}
              </ChartCard>

              <ChartCard title="Notice Period Breakdown">
                {salary.noticePeriodBreakdown?.length ? (
                  <ResponsiveContainer width="100%" height={240}>
                    <PieChart>
                      <Pie data={salary.noticePeriodBreakdown} dataKey="count" nameKey="notice_period" cx="50%" cy="50%" outerRadius={80} innerRadius={35} paddingAngle={3}>
                        {salary.noticePeriodBreakdown.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 6, fontSize: 12 }} />
                      <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: 'var(--text-muted)' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <EmptyChart />}
              </ChartCard>
            </div>

            {/* By Business Unit table */}
            {salary.byBusinessUnit?.length > 0 && (
              <div className="card" style={{ padding: 0 }}>
                <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
                  <span className="chart-title" style={{ margin: 0 }}>Salary by Business Unit — Detail</span>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Business Unit</th>
                        <th>Candidates</th>
                        <th>Avg Current Salary</th>
                        <th>Avg Expectation</th>
                        <th>Min Expectation</th>
                        <th>Max Expectation</th>
                      </tr>
                    </thead>
                    <tbody>
                      {salary.byBusinessUnit.map(r => (
                        <tr key={r.business_unit} style={{ cursor: 'default' }}>
                          <td style={{ fontWeight: 600 }}>{r.business_unit}</td>
                          <td className="text-muted">{r.count}</td>
                          <td>{r.avg_current ? fmtK(r.avg_current) : '—'}</td>
                          <td style={{ color: 'var(--accent-green)', fontWeight: 600 }}>{r.avg_expected ? fmtK(r.avg_expected) : '—'}</td>
                          <td className="text-muted">{r.min_expected ? fmtK(r.min_expected) : '—'}</td>
                          <td className="text-muted">{r.max_expected ? fmtK(r.max_expected) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        {/* ── PIPELINE TAB ── */}
        {tab === 'Pipeline' && pipeline && (
          <>
            <div className="stats-grid" style={{ marginBottom: 24 }}>
              <div className="stat-card" style={{ '--accent-color': 'var(--accent-green)' }}>
                <div className="stat-label">Conversion Rate</div>
                <div className="stat-value">{pipeline.conversionRate}%</div>
                <div className="stat-sub">Screened → Hired</div>
              </div>
              <div className="stat-card" style={{ '--accent-color': 'var(--accent)' }}>
                <div className="stat-label">Total Screened</div>
                <div className="stat-value">{pipeline.funnel?.find(f => f.stage === 'Screened')?.count || 0}</div>
                <div className="stat-sub">Entry point</div>
              </div>
              <div className="stat-card" style={{ '--accent-color': 'var(--accent-green)' }}>
                <div className="stat-label">Hired</div>
                <div className="stat-value">{pipeline.funnel?.find(f => f.stage === 'Hired')?.count || 0}</div>
                <div className="stat-sub">Successful placements</div>
              </div>
              <div className="stat-card" style={{ '--accent-color': 'var(--accent-red)' }}>
                <div className="stat-label">Rejected</div>
                <div className="stat-value">{pipeline.funnel?.find(f => f.stage === 'Rejected')?.count || 0}</div>
                <div className="stat-sub">Declined candidates</div>
              </div>
            </div>

            <div className="charts-grid">
              <ChartCard title="Pipeline Funnel">
                {pipeline.funnel?.some(f => f.count > 0) ? (
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={pipeline.funnel} barSize={30}>
                      <XAxis dataKey="stage" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                      <Bar dataKey="count" name="Candidates" radius={[4, 4, 0, 0]}>
                        {pipeline.funnel.map((entry, i) => {
                          const stageColor = { Screened: '#38bdf8', Shortlisted: '#a78bfa', Interviewed: '#fbbf24', Offer: '#fb923c', Hired: '#34d399', Rejected: '#f87171', Withdrawn: '#64748b' };
                          return <Cell key={i} fill={stageColor[entry.stage] || '#38bdf8'} />;
                        })}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : <EmptyChart />}
              </ChartCard>

              <ChartCard title="Candidates by Source">
                {pipeline.bySource?.length ? (
                  <ResponsiveContainer width="100%" height={260}>
                    <PieChart>
                      <Pie data={pipeline.bySource} dataKey="count" nameKey="source" cx="50%" cy="50%" outerRadius={80} innerRadius={35} paddingAngle={3}>
                        {pipeline.bySource.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 6, fontSize: 12 }} />
                      <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: 'var(--text-muted)' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <EmptyChart />}
              </ChartCard>
            </div>

            {/* Relocation willingness */}
            {pipeline.byRelocate?.length > 0 && (
              <div className="card">
                <div className="chart-title">Relocation Willingness</div>
                <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                  {pipeline.byRelocate.map((r, i) => (
                    <div key={r.willing_to_relocate} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: COLORS[i % COLORS.length] }} />
                      <span style={{ fontSize: 13, color: 'var(--text)' }}>{r.willing_to_relocate}</span>
                      <span style={{ fontWeight: 700, color: 'var(--text)', fontFamily: 'var(--font-heading)' }}>{r.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
