const express = require('express');
const router = express.Router();
const { db } = require('../db');

const STAGES = ['Screened', 'Shortlisted', 'Interviewed', 'Offer', 'Hired', 'Rejected', 'Withdrawn'];

// GET all candidates with optional filters
router.get('/', (req, res) => {
  try {
    const { stage, search, business_unit, location, source } = req.query;
    let query = 'SELECT * FROM candidates WHERE 1=1';
    const params = [];

    if (stage && stage !== 'All') { query += ' AND stage = ?'; params.push(stage); }
    if (business_unit && business_unit !== 'All') { query += ' AND business_unit = ?'; params.push(business_unit); }
    if (location && location !== 'All') { query += ' AND location = ?'; params.push(location); }
    if (source && source !== 'All') { query += ' AND source = ?'; params.push(source); }
    if (search) {
      query += ' AND (name LIKE ? OR email LIKE ? OR current_company LIKE ? OR roles_considered LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s, s, s);
    }

    query += ' ORDER BY created_at DESC';
    const candidates = db.prepare(query).all(...params);
    res.json(candidates);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET single candidate with notes, stage history, custom values
router.get('/:id', (req, res) => {
  try {
    const candidate = db.prepare('SELECT * FROM candidates WHERE id = ?').get(req.params.id);
    if (!candidate) return res.status(404).json({ error: 'Candidate not found' });

    const notes = db.prepare('SELECT * FROM candidate_notes WHERE candidate_id = ? ORDER BY created_at DESC').all(req.params.id);
    const stageHistory = db.prepare('SELECT * FROM candidate_stage_history WHERE candidate_id = ? ORDER BY changed_at ASC').all(req.params.id);
    const customValues = db.prepare('SELECT * FROM candidate_custom_values WHERE candidate_id = ?').all(req.params.id);

    // Parse benefits JSON
    if (candidate.benefits) {
      try { candidate.benefits = JSON.parse(candidate.benefits); } catch {}
    }

    res.json({ ...candidate, notes, stageHistory, customValues });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create candidate
router.post('/', (req, res) => {
  try {
    const {
      name, email, linkedin_url, gender, race, location, willing_to_relocate,
      education, years_experience, current_company, reason_for_leaving, notice_period,
      current_salary, benefits, salary_expectation, business_unit, roles_considered,
      general_notes, tas, tss, source, source_other, agency_name, customFields
    } = req.body;

    if (!name || !name.trim()) return res.status(400).json({ error: 'Candidate name is required' });

    const result = db.prepare(`
      INSERT INTO candidates (name, email, linkedin_url, gender, race, location, willing_to_relocate,
        education, years_experience, current_company, reason_for_leaving, notice_period,
        current_salary, benefits, salary_expectation, business_unit, roles_considered,
        general_notes, tas, tss, source, source_other, agency_name)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      name.trim(), email, linkedin_url, gender, race, location, willing_to_relocate,
      education, years_experience, current_company, reason_for_leaving, notice_period,
      current_salary ? parseInt(current_salary) : null,
      benefits ? JSON.stringify(Array.isArray(benefits) ? benefits : [benefits]) : null,
      salary_expectation ? parseInt(salary_expectation) : null,
      business_unit, roles_considered, general_notes, tas, tss, source, source_other, agency_name
    );

    const candidateId = result.lastInsertRowid;

    // Record initial stage
    db.prepare('INSERT INTO candidate_stage_history (candidate_id, stage, note) VALUES (?, ?, ?)').run(
      candidateId, 'Screened', 'Initial screening completed'
    );

    // Save custom fields
    if (customFields && typeof customFields === 'object') {
      const insertCustom = db.prepare('INSERT OR REPLACE INTO candidate_custom_values (candidate_id, field_key, value) VALUES (?, ?, ?)');
      for (const [key, value] of Object.entries(customFields)) {
        insertCustom.run(candidateId, key, value);
      }
    }

    res.json({ id: candidateId, message: 'Candidate created successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update candidate
router.put('/:id', (req, res) => {
  try {
    const {
      name, email, linkedin_url, gender, race, location, willing_to_relocate,
      education, years_experience, current_company, reason_for_leaving, notice_period,
      current_salary, benefits, salary_expectation, business_unit, roles_considered,
      general_notes, tas, tss, source, source_other, agency_name, customFields
    } = req.body;

    db.prepare(`
      UPDATE candidates SET name=?, email=?, linkedin_url=?, gender=?, race=?, location=?,
        willing_to_relocate=?, education=?, years_experience=?, current_company=?,
        reason_for_leaving=?, notice_period=?, current_salary=?, benefits=?,
        salary_expectation=?, business_unit=?, roles_considered=?, general_notes=?,
        tas=?, tss=?, source=?, source_other=?, agency_name=?, updated_at=CURRENT_TIMESTAMP
      WHERE id=?
    `).run(
      name, email, linkedin_url, gender, race, location, willing_to_relocate,
      education, years_experience, current_company, reason_for_leaving, notice_period,
      current_salary ? parseInt(current_salary) : null,
      benefits ? JSON.stringify(Array.isArray(benefits) ? benefits : [benefits]) : null,
      salary_expectation ? parseInt(salary_expectation) : null,
      business_unit, roles_considered, general_notes, tas, tss, source, source_other, agency_name,
      req.params.id
    );

    if (customFields && typeof customFields === 'object') {
      const insertCustom = db.prepare('INSERT OR REPLACE INTO candidate_custom_values (candidate_id, field_key, value) VALUES (?, ?, ?)');
      for (const [key, value] of Object.entries(customFields)) {
        insertCustom.run(req.params.id, key, value);
      }
    }

    res.json({ message: 'Candidate updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE candidate
router.delete('/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM candidate_custom_values WHERE candidate_id = ?').run(req.params.id);
    db.prepare('DELETE FROM candidate_notes WHERE candidate_id = ?').run(req.params.id);
    db.prepare('DELETE FROM candidate_stage_history WHERE candidate_id = ?').run(req.params.id);
    db.prepare('DELETE FROM candidates WHERE id = ?').run(req.params.id);
    res.json({ message: 'Candidate deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST add note
router.post('/:id/notes', (req, res) => {
  try {
    const { note, created_by } = req.body;
    if (!note || !note.trim()) return res.status(400).json({ error: 'Note text is required' });
    db.prepare('INSERT INTO candidate_notes (candidate_id, note, created_by) VALUES (?, ?, ?)').run(
      req.params.id, note.trim(), created_by || 'Recruiter'
    );
    res.json({ message: 'Note added' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE note
router.delete('/:id/notes/:noteId', (req, res) => {
  try {
    db.prepare('DELETE FROM candidate_notes WHERE id = ? AND candidate_id = ?').run(req.params.noteId, req.params.id);
    res.json({ message: 'Note deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST update stage
router.post('/:id/stage', (req, res) => {
  try {
    const { stage, note } = req.body;
    if (!STAGES.includes(stage)) return res.status(400).json({ error: 'Invalid stage' });

    db.prepare('UPDATE candidates SET stage = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(stage, req.params.id);
    db.prepare('INSERT INTO candidate_stage_history (candidate_id, stage, note) VALUES (?, ?, ?)').run(
      req.params.id, stage, note || ''
    );

    res.json({ message: 'Stage updated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

// DELETE bulk — delete multiple candidates
router.delete('/bulk', (req, res) => {
  try {
    const { ids } = req.body;
    if (!ids || !ids.length) return res.status(400).json({ error: 'No IDs provided' });
    const placeholders = ids.map(() => '?').join(',');
    db.prepare(`DELETE FROM candidate_custom_values WHERE candidate_id IN (${placeholders})`).run(...ids);
    db.prepare(`DELETE FROM candidate_notes WHERE candidate_id IN (${placeholders})`).run(...ids);
    db.prepare(`DELETE FROM candidate_stage_history WHERE candidate_id IN (${placeholders})`).run(...ids);
    db.prepare(`DELETE FROM candidate_files WHERE candidate_id IN (${placeholders})`).run(...ids);
    db.prepare(`DELETE FROM candidates WHERE id IN (${placeholders})`).run(...ids);
    res.json({ message: `Deleted ${ids.length} candidates` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
