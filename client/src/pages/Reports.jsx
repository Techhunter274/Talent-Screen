import { useState, useEffect } from 'react';
import { api } from '../api';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie, Legend
} from 'recharts';

const COLORS = ['#38bdf8','#a78bfa','#34d399','#fbbf24','#fb923c','#f87171','#64748b','#e879f9'];
const fmtK = (n) => n >= 1000 ? `R ${(n/1000).toFixed(0)}k` : `R ${n}`;
const TABS = ['Overview','Demographics','Compensation','Pipeline'];

const STAGE_COLORS = {
  Screened:'#38bdf8', Shortlisted:'#a78bfa', Interviewed:'#fbbf24',
  Offer:'#fb923c', Hired:'#34d399', Rejected:'#f87171', Withdrawn:'#64748b'
};

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background:'var(--card)', border:'1px solid var(--border)', borderRadius:6, padding:'8px 12px', fontSize:12 }}>
      {label && <p style={{ color:'var(--text-muted)', marginBottom:4 }}>{label}</p>}
      {payload.map((p,i) => (
        <p key={i} style={{ color: p.color||'var(--text)', fontWeight:600 }}>
          {p.name}: {typeof p.value==='number' && (p.name?.toLowerCase().includes('salary') || p.name?.toLowerCase().includes('avg')) ? fmtK(p.value) : p.value}
        </p>
      ))}
    </div>
  );
};

function ChartCard({ title, children, style }) {
  return (
    <div className="chart-card" style={style}>
      <div className="chart-title">{title}</div>
      {children}
    </div>
  );
}

function EmptyChart({ message = 'No data yet — add candidates to see this chart' }) {
  return (
    <div style={{ height:200, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', color:'var(--text-muted)', fontSize:13, gap:8 }}>
      <span style={{ fontSize:28, opacity:0.3 }}>◫</span>
      <p style={{ textAlign:'center', maxWidth:240, lineHeight:1.5 }}>{message}</p>
    </div>
  );
}

function DownloadBar({ tab }) {
  const endpoints = {
    Overview: { key:'candidates', label:'All Candidates' },
    Demographics: { key:'demographics', label:'Demographics' },
    Compensation: { key:'salary', label:'Salary Data' },
    Pipeline: { key:'pipeline', label:'Pipeline' },
  };
  const e = endpoints[tab];
  if (!e) return null;
  return (
    <div style={{ display:'flex', alignItems:'center', gap:8, padding:'12px 0', marginBottom:20, borderBottom:'1px solid var(--border)' }}>
      <span style={{ fontSize:12, color:'var(--text-muted)', marginRight:4 }}>Download {e.label}:</span>
      <a
        href={`/api/reports/download/${e.key}?format=csv`}
        download
        className="btn btn-ghost btn-sm"
        style={{ fontSize:11 }}
      >
        ↓ CSV
      </a>
      <a
        href={`/api/reports/download/${e.key}?format=xlsx`}
        download
        className="btn btn-ghost btn-sm"
        style={{ fontSize:11, color:'var(--accent-green)' }}
      >
        ↓ Excel (.xlsx)
      </a>
    </div>
  );
}

export default function Reports() {
  const [tab, setTab] = useState('Overview');
  const [summary, setSummary] = useState(null);
  const [demo, setDemo] = useState(null);
  const [salary, setSalary] = useState(null);
  const [pipeline, setPipeline] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      api.getSummary(),
      api.getDemographics(),
      api.getSalary(),
      api.getPipeline()
    ]).then(([s, d, sal, p]) => {
      setSummary(s); setDemo(d); setSalary(sal); setPipeline(p);
      setLoading(false);
    }).catch(err => {
      setError(err.message);
      setLoading(false);
    });
  }, []);

  if (loading) return (
    <>
      <div className="page-header">
        <div className="page-header-left"><h2>Reports & Analytics</h2></div>
      </div>
      <div className="loading">Loading reports…</div>
    </>
  );

  if (error) return (
    <>
      <div className="page-header">
        <div className="page-header-left"><h2>Reports & Analytics</h2></div>
      </div>
      <div className="page-body">
        <div className="card" style={{ padding:32, textAlign:'center' }}>
          <div style={{ fontSize:32, marginBottom:12 }}>⚠️</div>
          <h3 style={{ fontFamily:'var(--font-heading)', marginBottom:8 }}>Could not load reports</h3>
          <p style={{ color:'var(--text-muted)', fontSize:13, marginBottom:16 }}>{error}</p>
          <p style={{ color:'var(--text-muted)', fontSize:12 }}>
            Check that your Railway deployment is running and visit{' '}
            <code style={{ background:'var(--surface)', padding:'2px 6px', borderRadius:4 }}>/api/health</code>
            {' '}to verify the server is up.
          </p>
          <button className="btn btn-primary mt-4" onClick={() => window.location.reload()}>Retry</button>
        </div>
      </div>
    </>
  );

  return (
    <>
      <div className="page-header">
        <div className="page-header-left">
          <h2>Reports & Analytics</h2>
          <p>Screening data, pipeline metrics, and demographic insights</p>
        </div>
      </div>

      {/* Tab bar */}
      <div style={{ padding:'0 32px', borderBottom:'1px solid var(--border)', background:'var(--surface)', display:'flex', gap:4 }}>
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding:'12px 16px', background:'none', border:'none',
            borderBottom:`2px solid ${tab===t ? 'var(--accent)' : 'transparent'}`,
            color: tab===t ? 'var(--accent)' : 'var(--text-muted)',
            fontFamily:'var(--font-body)', fontSize:13, fontWeight: tab===t ? 600 : 400,
            cursor:'pointer', transition:'all 0.15s', marginBottom:-1
          }}>{t}</button>
        ))}
      </div>

      <div className="page-body">
        <DownloadBar tab={tab} />

        {/* ── OVERVIEW ── */}
        {tab === 'Overview' && summary && (
          <>
            <div className="stats-grid">
              {[
                { label:'Total Candidates', value: summary.total, sub:'All time', color:'var(--accent)' },
                { label:'This Week', value: summary.thisWeek, sub:'New screenings (7 days)', color:'var(--accent-purple)' },
                { label:'Active Pipeline', value: summary.activeInPipeline, sub:'Not yet closed', color:'var(--accent-amber)' },
                { label:'Avg Salary Expectation', value: summary.avgSalaryExpectation ? fmtK(summary.avgSalaryExpectation) : '—', sub:'Annual, where captured', color:'var(--accent-green)' },
              ].map(s => (
                <div key={s.label} className="stat-card" style={{ '--accent-color': s.color }}>
                  <div className="stat-label">{s.label}</div>
                  <div className="stat-value" style={{ fontSize: typeof s.value === 'string' ? 22 : 32 }}>{s.value}</div>
                  <div className="stat-sub">{s.sub}</div>
                </div>
              ))}
            </div>

            <div className="charts-grid">
              <ChartCard title="Pipeline Stage Distribution">
                {summary.byStage?.length ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={summary.byStage} barSize={28}>
                      <XAxis dataKey="stage" tick={{ fill:'var(--text-muted)', fontSize:11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill:'var(--text-muted)', fontSize:11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill:'rgba(255,255,255,0.03)' }} />
                      <Bar dataKey="count" name="Candidates" radius={[4,4,0,0]}>
                        {summary.byStage.map(e => <Cell key={e.stage} fill={STAGE_COLORS[e.stage] || '#38bdf8'} />)}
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
                        {summary.byBusinessUnit.map((_,i) => <Cell key={i} fill={COLORS[i%COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ background:'var(--card)', border:'1px solid var(--border)', borderRadius:6, fontSize:12 }} />
                      <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize:11, color:'var(--text-muted)' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <EmptyChart />}
              </ChartCard>
            </div>

            {/* Recent screenings table */}
            {summary.recentScreenings?.length > 0 && (
              <div className="card" style={{ padding:0 }}>
                <div style={{ padding:'14px 20px', borderBottom:'1px solid var(--border)' }}>
                  <span className="chart-title" style={{ margin:0 }}>Recent Screenings</span>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr><th>Candidate</th><th>Company</th><th>Role(s)</th><th>Business Unit</th><th>Stage</th><th>Screened</th></tr>
                    </thead>
                    <tbody>
                      {summary.recentScreenings.map(c => (
                        <tr key={c.id} style={{ cursor:'default' }}>
                          <td><div style={{ fontWeight:600 }}>{c.name}</div><div style={{ fontSize:11, color:'var(--text-muted)' }}>{c.email}</div></td>
                          <td className="text-muted">{c.current_company||'—'}</td>
                          <td className="text-muted truncate" style={{ maxWidth:160 }}>{c.roles_considered||'—'}</td>
                          <td>{c.business_unit ? <span className="badge" style={{ background:'var(--accent-dim)', color:'var(--accent)' }}>{c.business_unit}</span> : '—'}</td>
                          <td><span className={`stage-badge stage-${c.stage}`}>{c.stage}</span></td>
                          <td className="text-muted" style={{ fontSize:12 }}>{c.created_at ? new Date(c.created_at).toLocaleDateString('en-ZA') : ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        {/* ── DEMOGRAPHICS ── */}
        {tab === 'Demographics' && demo && (
          <>
            <div className="charts-grid">
              {[
                { title:'Race Distribution', data: demo.byRace, key:'race' },
                { title:'Gender Distribution', data: demo.byGender, key:'gender', pie:true },
                { title:'Province / Location', data: demo.byLocation, key:'location' },
                { title:'Education Level', data: demo.byEducation, key:'education' },
              ].map(({ title, data, key, pie }) => (
                <ChartCard key={title} title={title}>
                  {data?.length ? (
                    pie ? (
                      <ResponsiveContainer width="100%" height={220}>
                        <PieChart>
                          <Pie data={data} dataKey="count" nameKey={key} cx="50%" cy="50%" outerRadius={80} innerRadius={40} paddingAngle={3}>
                            {data.map((_,i) => <Cell key={i} fill={COLORS[i%COLORS.length]} />)}
                          </Pie>
                          <Tooltip contentStyle={{ background:'var(--card)', border:'1px solid var(--border)', borderRadius:6, fontSize:12 }} />
                          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize:11, color:'var(--text-muted)' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={data} layout="vertical" barSize={16}>
                          <XAxis type="number" tick={{ fill:'var(--text-muted)', fontSize:11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                          <YAxis type="category" dataKey={key} tick={{ fill:'var(--text-muted)', fontSize:10 }} axisLine={false} tickLine={false} width={100} />
                          <Tooltip content={<ChartTooltip />} cursor={{ fill:'rgba(255,255,255,0.03)' }} />
                          <Bar dataKey="count" name="Candidates" radius={[0,4,4,0]}>
                            {data.map((_,i) => <Cell key={i} fill={COLORS[i%COLORS.length]} />)}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )
                  ) : <EmptyChart />}
                </ChartCard>
              ))}
            </div>

            <ChartCard title="Years of Experience">
              {demo.byExperience?.length ? (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={demo.byExperience} barSize={32}>
                    <XAxis dataKey="years_experience" tick={{ fill:'var(--text-muted)', fontSize:11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill:'var(--text-muted)', fontSize:11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill:'rgba(255,255,255,0.03)' }} />
                    <Bar dataKey="count" name="Candidates" fill="#34d399" radius={[4,4,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <EmptyChart />}
            </ChartCard>
          </>
        )}

        {/* ── COMPENSATION ── */}
        {tab === 'Compensation' && salary && (
          <>
            <div className="stats-grid" style={{ marginBottom:24 }}>
              {[
                { label:'Avg Current Salary', value: salary.overall.avg_current ? fmtK(salary.overall.avg_current) : '—', color:'var(--accent-green)' },
                { label:'Avg Expectation', value: salary.overall.avg_expected ? fmtK(salary.overall.avg_expected) : '—', color:'var(--accent)' },
                { label:'Min Expectation', value: salary.overall.min_expected ? fmtK(salary.overall.min_expected) : '—', color:'var(--accent-amber)' },
                { label:'Max Expectation', value: salary.overall.max_expected ? fmtK(salary.overall.max_expected) : '—', color:'var(--accent-orange)' },
              ].map(s => (
                <div key={s.label} className="stat-card" style={{ '--accent-color': s.color }}>
                  <div className="stat-label">{s.label}</div>
                  <div className="stat-value" style={{ fontSize:22 }}>{s.value}</div>
                  <div className="stat-sub">Annual</div>
                </div>
              ))}
            </div>

            <div className="charts-grid">
              <ChartCard title="Avg Salary by Business Unit">
                {salary.byBusinessUnit?.length ? (
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={salary.byBusinessUnit} barSize={22}>
                      <XAxis dataKey="business_unit" tick={{ fill:'var(--text-muted)', fontSize:11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill:'var(--text-muted)', fontSize:11 }} axisLine={false} tickLine={false} tickFormatter={v => `R${(v/1000).toFixed(0)}k`} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill:'rgba(255,255,255,0.03)' }} />
                      <Bar dataKey="avg_expected" name="Avg Expected" fill="#38bdf8" radius={[4,4,0,0]} />
                      <Bar dataKey="avg_current" name="Avg Current" fill="#34d399" radius={[4,4,0,0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <EmptyChart />}
              </ChartCard>

              <ChartCard title="Notice Period Breakdown">
                {salary.noticePeriodBreakdown?.length ? (
                  <ResponsiveContainer width="100%" height={240}>
                    <PieChart>
                      <Pie data={salary.noticePeriodBreakdown} dataKey="count" nameKey="notice_period" cx="50%" cy="50%" outerRadius={80} innerRadius={35} paddingAngle={3}>
                        {salary.noticePeriodBreakdown.map((_,i) => <Cell key={i} fill={COLORS[i%COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ background:'var(--card)', border:'1px solid var(--border)', borderRadius:6, fontSize:12 }} />
                      <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize:11, color:'var(--text-muted)' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <EmptyChart />}
              </ChartCard>
            </div>

            {salary.byBusinessUnit?.length > 0 && (
              <div className="card" style={{ padding:0 }}>
                <div style={{ padding:'14px 20px', borderBottom:'1px solid var(--border)' }}>
                  <span className="chart-title" style={{ margin:0 }}>Salary by Business Unit — Detail</span>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Business Unit</th><th>Candidates</th><th>Avg Current Salary</th><th>Avg Expectation</th><th>Min</th><th>Max</th></tr></thead>
                    <tbody>
                      {salary.byBusinessUnit.map(r => (
                        <tr key={r.business_unit} style={{ cursor:'default' }}>
                          <td style={{ fontWeight:600 }}>{r.business_unit}</td>
                          <td className="text-muted">{r.count}</td>
                          <td>{r.avg_current ? fmtK(r.avg_current) : '—'}</td>
                          <td style={{ color:'var(--accent-green)', fontWeight:600 }}>{r.avg_expected ? fmtK(r.avg_expected) : '—'}</td>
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

        {/* ── PIPELINE ── */}
        {tab === 'Pipeline' && pipeline && (
          <>
            <div className="stats-grid" style={{ marginBottom:24 }}>
              {[
                { label:'Conversion Rate', value:`${pipeline.conversionRate}%`, sub:'Screened → Hired', color:'var(--accent-green)' },
                { label:'Total Screened', value: pipeline.funnel?.find(f=>f.stage==='Screened')?.count||0, sub:'Entry point', color:'var(--accent)' },
                { label:'Hired', value: pipeline.funnel?.find(f=>f.stage==='Hired')?.count||0, sub:'Successful placements', color:'var(--accent-green)' },
                { label:'Rejected', value: pipeline.funnel?.find(f=>f.stage==='Rejected')?.count||0, sub:'Declined', color:'var(--accent-red)' },
              ].map(s => (
                <div key={s.label} className="stat-card" style={{ '--accent-color': s.color }}>
                  <div className="stat-label">{s.label}</div>
                  <div className="stat-value" style={{ fontSize: typeof s.value === 'string' ? 28 : 32 }}>{s.value}</div>
                  <div className="stat-sub">{s.sub}</div>
                </div>
              ))}
            </div>

            <div className="charts-grid">
              <ChartCard title="Pipeline Funnel">
                {pipeline.funnel?.some(f=>f.count>0) ? (
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={pipeline.funnel} barSize={30}>
                      <XAxis dataKey="stage" tick={{ fill:'var(--text-muted)', fontSize:11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill:'var(--text-muted)', fontSize:11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill:'rgba(255,255,255,0.03)' }} />
                      <Bar dataKey="count" name="Candidates" radius={[4,4,0,0]}>
                        {pipeline.funnel.map(e => <Cell key={e.stage} fill={STAGE_COLORS[e.stage]||'#38bdf8'} />)}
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
                        {pipeline.bySource.map((_,i) => <Cell key={i} fill={COLORS[i%COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ background:'var(--card)', border:'1px solid var(--border)', borderRadius:6, fontSize:12 }} />
                      <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize:11, color:'var(--text-muted)' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <EmptyChart />}
              </ChartCard>
            </div>

            {pipeline.byRelocate?.length > 0 && (
              <div className="card">
                <div className="chart-title">Relocation Willingness</div>
                <div style={{ display:'flex', gap:20, flexWrap:'wrap' }}>
                  {pipeline.byRelocate.map((r,i) => (
                    <div key={r.willing_to_relocate} style={{ display:'flex', alignItems:'center', gap:8 }}>
                      <div style={{ width:10, height:10, borderRadius:'50%', background:COLORS[i%COLORS.length] }} />
                      <span style={{ fontSize:13 }}>{r.willing_to_relocate}</span>
                      <span style={{ fontFamily:'var(--font-heading)', fontSize:16, fontWeight:700 }}>{r.count}</span>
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
