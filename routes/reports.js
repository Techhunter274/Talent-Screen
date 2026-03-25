const express = require('express');
const router = express.Router();
const { db } = require('../db');

// ── helpers ──────────────────────────────────────────────────────────────────
const safe = (fn) => (req, res) => {
  try { fn(req, res); }
  catch (err) { console.error(err); res.status(500).json({ error: err.message }); }
};

// GET /api/reports/summary
router.get('/summary', safe((req, res) => {
  const total = db.prepare('SELECT COUNT(*) as count FROM candidates').get();
  const byStage = db.prepare('SELECT stage, COUNT(*) as count FROM candidates GROUP BY stage ORDER BY count DESC').all();
  const byBusinessUnit = db.prepare("SELECT business_unit, COUNT(*) as count FROM candidates WHERE business_unit IS NOT NULL AND business_unit != '' GROUP BY business_unit ORDER BY count DESC").all();
  const recentScreenings = db.prepare('SELECT id, name, email, current_company, roles_considered, stage, business_unit, created_at FROM candidates ORDER BY created_at DESC LIMIT 8').all();
  const thisWeek = db.prepare("SELECT COUNT(*) as count FROM candidates WHERE created_at >= datetime('now', '-7 days')").get();
  const avgSalary = db.prepare('SELECT AVG(salary_expectation) as avg FROM candidates WHERE salary_expectation > 0').get();
  const activeInPipeline = db.prepare("SELECT COUNT(*) as count FROM candidates WHERE stage NOT IN ('Rejected','Withdrawn','Hired')").get();

  res.json({
    total: total.count,
    thisWeek: thisWeek.count,
    activeInPipeline: activeInPipeline.count,
    avgSalaryExpectation: Math.round(avgSalary.avg) || 0,
    byStage,
    byBusinessUnit,
    recentScreenings
  });
}));

// GET /api/reports/demographics
router.get('/demographics', safe((req, res) => {
  const byRace = db.prepare("SELECT race, COUNT(*) as count FROM candidates WHERE race IS NOT NULL AND race != '' GROUP BY race ORDER BY count DESC").all();
  const byGender = db.prepare("SELECT gender, COUNT(*) as count FROM candidates WHERE gender IS NOT NULL AND gender != '' GROUP BY gender").all();
  const byLocation = db.prepare("SELECT location, COUNT(*) as count FROM candidates WHERE location IS NOT NULL AND location != '' GROUP BY location ORDER BY count DESC").all();
  const byEducation = db.prepare("SELECT education, COUNT(*) as count FROM candidates WHERE education IS NOT NULL AND education != '' GROUP BY education ORDER BY count DESC").all();
  const byExperience = db.prepare("SELECT years_experience, COUNT(*) as count FROM candidates WHERE years_experience IS NOT NULL AND years_experience != '' GROUP BY years_experience").all();
  res.json({ byRace, byGender, byLocation, byEducation, byExperience });
}));

// GET /api/reports/salary
router.get('/salary', safe((req, res) => {
  const overall = db.prepare('SELECT AVG(current_salary) as avg_current, AVG(salary_expectation) as avg_expected, MIN(salary_expectation) as min_expected, MAX(salary_expectation) as max_expected, COUNT(*) as count FROM candidates WHERE salary_expectation > 0').get();
  const byBusinessUnit = db.prepare("SELECT business_unit, ROUND(AVG(current_salary)) as avg_current, ROUND(AVG(salary_expectation)) as avg_expected, MIN(salary_expectation) as min_expected, MAX(salary_expectation) as max_expected, COUNT(*) as count FROM candidates WHERE salary_expectation > 0 AND business_unit IS NOT NULL AND business_unit != '' GROUP BY business_unit ORDER BY avg_expected DESC").all();
  const byExperience = db.prepare("SELECT years_experience, ROUND(AVG(salary_expectation)) as avg_expected, COUNT(*) as count FROM candidates WHERE salary_expectation > 0 AND years_experience IS NOT NULL GROUP BY years_experience").all();
  const noticePeriodBreakdown = db.prepare("SELECT notice_period, COUNT(*) as count FROM candidates WHERE notice_period IS NOT NULL AND notice_period != '' GROUP BY notice_period ORDER BY count DESC").all();
  res.json({
    overall: {
      avg_current: Math.round(overall.avg_current) || 0,
      avg_expected: Math.round(overall.avg_expected) || 0,
      min_expected: overall.min_expected || 0,
      max_expected: overall.max_expected || 0,
      count: overall.count
    },
    byBusinessUnit, byExperience, noticePeriodBreakdown
  });
}));

// GET /api/reports/pipeline
router.get('/pipeline', safe((req, res) => {
  const stages = ['Screened', 'Shortlisted', 'Interviewed', 'Offer', 'Hired', 'Rejected', 'Withdrawn'];
  const funnel = stages.map(stage => {
    const row = db.prepare('SELECT COUNT(*) as count FROM candidates WHERE stage = ?').get(stage);
    return { stage, count: row.count };
  });
  const bySource = db.prepare("SELECT source, COUNT(*) as count FROM candidates WHERE source IS NOT NULL AND source != '' GROUP BY source ORDER BY count DESC").all();
  const byRelocate = db.prepare("SELECT willing_to_relocate, COUNT(*) as count FROM candidates WHERE willing_to_relocate IS NOT NULL GROUP BY willing_to_relocate").all();
  const screened = funnel.find(f => f.stage === 'Screened')?.count || 0;
  const hired = funnel.find(f => f.stage === 'Hired')?.count || 0;
  const conversionRate = screened > 0 ? ((hired / screened) * 100).toFixed(1) : 0;
  res.json({ funnel, bySource, byRelocate, conversionRate });
}));

// ── DOWNLOADS ─────────────────────────────────────────────────────────────────

function toCSV(rows, columns) {
  if (!rows.length) return columns.join(',') + '\n';
  const escape = v => {
    if (v == null) return '';
    const s = String(v);
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = columns.join(',');
  const body = rows.map(r => columns.map(c => escape(r[c])).join(','));
  return [header, ...body].join('\n');
}

function toXLSX(rows, sheetName) {
  const XLSX = require('xlsx');
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

// GET /api/reports/download/candidates?format=csv|xlsx
router.get('/download/candidates', safe((req, res) => {
  const fmt = req.query.format || 'csv';
  const rows = db.prepare(`
    SELECT name, email, linkedin_url, gender, race, location, willing_to_relocate,
      education, years_experience, current_company, reason_for_leaving, notice_period,
      current_salary, salary_expectation, benefits, business_unit, roles_considered,
      stage, source, agency_name, tas, tss, general_notes,
      date(created_at) as screened_date
    FROM candidates ORDER BY created_at DESC
  `).all();

  if (fmt === 'xlsx') {
    const buf = toXLSX(rows, 'Candidates');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="talentscreen-candidates.xlsx"');
    return res.send(buf);
  }

  const cols = ['name','email','gender','race','location','willing_to_relocate','education','years_experience','current_company','notice_period','current_salary','salary_expectation','business_unit','roles_considered','stage','source','screened_date'];
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="talentscreen-candidates.csv"');
  res.send(toCSV(rows, cols));
}));

// GET /api/reports/download/demographics?format=csv|xlsx
router.get('/download/demographics', safe((req, res) => {
  const fmt = req.query.format || 'csv';
  const byRace = db.prepare("SELECT 'Race' as dimension, race as value, COUNT(*) as count FROM candidates WHERE race != '' AND race IS NOT NULL GROUP BY race").all();
  const byGender = db.prepare("SELECT 'Gender' as dimension, gender as value, COUNT(*) as count FROM candidates WHERE gender != '' AND gender IS NOT NULL GROUP BY gender").all();
  const byLocation = db.prepare("SELECT 'Province' as dimension, location as value, COUNT(*) as count FROM candidates WHERE location != '' AND location IS NOT NULL GROUP BY location").all();
  const byEdu = db.prepare("SELECT 'Education' as dimension, education as value, COUNT(*) as count FROM candidates WHERE education != '' AND education IS NOT NULL GROUP BY education").all();
  const rows = [...byRace, ...byGender, ...byLocation, ...byEdu];

  if (fmt === 'xlsx') {
    const buf = toXLSX(rows, 'Demographics');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="talentscreen-demographics.xlsx"');
    return res.send(buf);
  }
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="talentscreen-demographics.csv"');
  res.send(toCSV(rows, ['dimension', 'value', 'count']));
}));

// GET /api/reports/download/salary?format=csv|xlsx
router.get('/download/salary', safe((req, res) => {
  const fmt = req.query.format || 'csv';
  const rows = db.prepare(`
    SELECT name, current_company, business_unit, years_experience,
      current_salary, salary_expectation, notice_period, benefits, stage
    FROM candidates WHERE salary_expectation > 0 OR current_salary > 0
    ORDER BY salary_expectation DESC
  `).all();

  if (fmt === 'xlsx') {
    const buf = toXLSX(rows, 'Salary Data');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="talentscreen-salary.xlsx"');
    return res.send(buf);
  }
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="talentscreen-salary.csv"');
  res.send(toCSV(rows, ['name','current_company','business_unit','years_experience','current_salary','salary_expectation','notice_period','benefits','stage']));
}));

// GET /api/reports/download/pipeline?format=csv|xlsx
router.get('/download/pipeline', safe((req, res) => {
  const fmt = req.query.format || 'csv';
  const rows = db.prepare(`
    SELECT stage, COUNT(*) as count,
      ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM candidates), 1) as percentage
    FROM candidates GROUP BY stage ORDER BY count DESC
  `).all();

  if (fmt === 'xlsx') {
    const buf = toXLSX(rows, 'Pipeline');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="talentscreen-pipeline.xlsx"');
    return res.send(buf);
  }
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="talentscreen-pipeline.csv"');
  res.send(toCSV(rows, ['stage', 'count', 'percentage']));
}));

module.exports = router;
