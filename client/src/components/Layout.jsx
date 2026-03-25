import { NavLink } from 'react-router-dom';

const STAGES_ALL = ['Screened', 'Shortlisted', 'Interviewed', 'Offer', 'Hired', 'Rejected', 'Withdrawn'];

const icons = {
  dashboard: '◈',
  candidates: '⊞',
  reports: '◫',
  admin: '⊕',
  add: '+',
};

export default function Layout({ children }) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <h1>Talent<span>Screen</span></h1>
          <p>Recruitment Platform</p>
        </div>

        <nav className="sidebar-nav">
          <span className="nav-section-label">Overview</span>

          <NavLink to="/dashboard" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="nav-icon">◈</span>
            Dashboard
          </NavLink>

          <span className="nav-section-label">Pipeline</span>

          <NavLink to="/candidates" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="nav-icon">⊞</span>
            All Candidates
          </NavLink>

          <NavLink to="/candidates/new" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="nav-icon">+</span>
            New Screening
          </NavLink>

          <NavLink to="/import" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="nav-icon">⇪</span>
            Import CSV
          </NavLink>

          <span className="nav-section-label">Insights</span>

          <NavLink to="/reports" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="nav-icon">◫</span>
            Reports & Analytics
          </NavLink>

          <span className="nav-section-label">Settings</span>

          <NavLink to="/admin" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="nav-icon">⊕</span>
            Custom Fields
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          v1.0.0 · TalentScreen
        </div>
      </aside>

      <main className="main-content">
        {children}
      </main>
    </div>
  );
}
