const express = require('express');
const router = express.Router();
const { db } = require('../db');

// GET dashboard summary
router.get('/summary', (req, res) => {
  try {
    const total = db.prepare('SELECT COUNT(*) as count FROM candidates').get();
    const byStage = db.prepare('SELECT stage, COUNT(*) as count FROM candidates GROUP BY stage ORDER BY count DESC').all();
    const byBusinessUnit = db.prepare('SELECT business_unit, COUNT(*) as count FROM candidates WHERE business_unit IS NOT NULL AND business_unit != "" GROUP BY business_unit ORDER BY count DESC').all();
    const recentScreenings = db.prepare('SELECT id, name, email, current_company, roles_considered, stage, business_unit, created_at FROM candidates ORDER BY created_at DESC LIMIT 8').all();
    const thisWeek = db.prepare("SELECT COUNT(*) as count FROM candidates WHERE created_at >= datetime('now', '-7 days')").get();
    const avgSalary = db.prepare('SELECT AVG(salary_expectation) as avg FROM candidates WHERE salary_expectation > 0').get();
    const activeInPipeline = db.prepare("SELECT COUNT(*) as count FROM candidates WHERE stage NOT IN ('Rejected', 'Withdrawn', 'Hired')").get();

    res.json({
      total: total.count,
      thisWeek: thisWeek.count,
      activeInPipeline: activeInPipeline.count,
      avgSalaryExpectation: Math.round(avgSalary.avg) || 0,
      byStage,
      byBusinessUnit,
      recentScreenings
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET demographic breakdown
router.get('/demographics', (req, res) => {
  try {
    const byRace = db.prepare('SELECT race, COUNT(*) as count FROM candidates WHERE race IS NOT NULL AND race != "" GROUP BY race ORDER BY count DESC').all();
    const byGender = db.prepare('SELECT gender, COUNT(*) as count FROM candidates WHERE gender IS NOT NULL AND gender != "" GROUP BY gender').all();
    const byLocation = db.prepare('SELECT location, COUNT(*) as count FROM candidates WHERE location IS NOT NULL AND location != "" GROUP BY location ORDER BY count DESC').all();
    const byEducation = db.prepare('SELECT education, COUNT(*) as count FROM candidates WHERE education IS NOT NULL AND education != "" GROUP BY education ORDER BY count DESC').all();
    const byExperience = db.prepare('SELECT years_experience, COUNT(*) as count FROM candidates WHERE years_experience IS NOT NULL AND years_experience != "" GROUP BY years_experience').all();

    res.json({ byRace, byGender, byLocation, byEducation, byExperience });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET salary analytics
router.get('/salary', (req, res) => {
  try {
    const overall = db.prepare(`
      SELECT 
        AVG(current_salary) as avg_current,
        AVG(salary_expectation) as avg_expected,
        MIN(salary_expectation) as min_expected,
        MAX(salary_expectation) as max_expected,
        COUNT(*) as count
      FROM candidates WHERE salary_expectation > 0
    `).get();

    const byBusinessUnit = db.prepare(`
      SELECT business_unit,
        ROUND(AVG(current_salary)) as avg_current,
        ROUND(AVG(salary_expectation)) as avg_expected,
        MIN(salary_expectation) as min_expected,
        MAX(salary_expectation) as max_expected,
        COUNT(*) as count
      FROM candidates 
      WHERE salary_expectation > 0 AND business_unit IS NOT NULL AND business_unit != ""
      GROUP BY business_unit
      ORDER BY avg_expected DESC
    `).all();

    const byExperience = db.prepare(`
      SELECT years_experience,
        ROUND(AVG(salary_expectation)) as avg_expected,
        COUNT(*) as count
      FROM candidates
      WHERE salary_expectation > 0 AND years_experience IS NOT NULL
      GROUP BY years_experience
    `).all();

    const noticePeriodBreakdown = db.prepare(`
      SELECT notice_period, COUNT(*) as count FROM candidates
      WHERE notice_period IS NOT NULL AND notice_period != ""
      GROUP BY notice_period ORDER BY count DESC
    `).all();

    res.json({
      overall: {
        avg_current: Math.round(overall.avg_current) || 0,
        avg_expected: Math.round(overall.avg_expected) || 0,
        min_expected: overall.min_expected || 0,
        max_expected: overall.max_expected || 0,
        count: overall.count
      },
      byBusinessUnit,
      byExperience,
      noticePeriodBreakdown
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET pipeline metrics
router.get('/pipeline', (req, res) => {
  try {
    const stages = ['Screened', 'Shortlisted', 'Interviewed', 'Offer', 'Hired', 'Rejected', 'Withdrawn'];
    const funnel = stages.map(stage => {
      const row = db.prepare('SELECT COUNT(*) as count FROM candidates WHERE stage = ?').get(stage);
      return { stage, count: row.count };
    });

    const bySource = db.prepare('SELECT source, COUNT(*) as count FROM candidates WHERE source IS NOT NULL AND source != "" GROUP BY source ORDER BY count DESC').all();
    const byRelocate = db.prepare('SELECT willing_to_relocate, COUNT(*) as count FROM candidates WHERE willing_to_relocate IS NOT NULL GROUP BY willing_to_relocate').all();

    const conversionRate = (() => {
      const screened = funnel.find(f => f.stage === 'Screened')?.count || 0;
      const hired = funnel.find(f => f.stage === 'Hired')?.count || 0;
      return screened > 0 ? ((hired / screened) * 100).toFixed(1) : 0;
    })();

    res.json({ funnel, bySource, byRelocate, conversionRate });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
