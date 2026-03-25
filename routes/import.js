const express = require('express');
const router = express.Router();
const { db } = require('../db');

// Column name aliases — maps common CSV header variations to our field names
const ALIASES = {
  // name
  name: 'name', candidate_name: 'name', 'candidate name': 'name', full_name: 'name', 'full name': 'name',
  // email
  email: 'email', email_address: 'email', 'email address': 'email',
  // linkedin
  linkedin: 'linkedin_url', linkedin_url: 'linkedin_url', 'linkedin url': 'linkedin_url', 'linkedin profile': 'linkedin_url',
  // gender
  gender: 'gender',
  // race
  race: 'race', ethnicity: 'race',
  // location
  location: 'location', province: 'location', 'current location': 'location', 'province of residence': 'location',
  // relocate
  willing_to_relocate: 'willing_to_relocate', relocate: 'willing_to_relocate', 'willing to relocate': 'willing_to_relocate',
  // education
  education: 'education', 'highest education': 'education', 'level of education': 'education', 'highest level of education': 'education',
  // experience
  years_experience: 'years_experience', experience: 'years_experience', 'years of experience': 'years_experience', 'years experience': 'years_experience',
  // company
  current_company: 'current_company', company: 'current_company', employer: 'current_company', 'current employer': 'current_company', 'current company': 'current_company',
  // reason
  reason_for_leaving: 'reason_for_leaving', reason: 'reason_for_leaving', 'reason for leaving': 'reason_for_leaving', motivation: 'reason_for_leaving',
  // notice
  notice_period: 'notice_period', notice: 'notice_period', 'notice period': 'notice_period',
  // salary
  current_salary: 'current_salary', salary: 'current_salary', 'current salary': 'current_salary', 'current annual salary': 'current_salary',
  // benefits
  benefits: 'benefits',
  // salary expectation
  salary_expectation: 'salary_expectation', 'salary expectation': 'salary_expectation', expected_salary: 'salary_expectation', 'expected salary': 'salary_expectation', 'salary expectations': 'salary_expectation',
  // business unit
  business_unit: 'business_unit', 'business unit': 'business_unit', bu: 'business_unit', department: 'business_unit',
  // roles
  roles_considered: 'roles_considered', role: 'roles_considered', roles: 'roles_considered', 'roles considered': 'roles_considered', position: 'roles_considered', 'role considered': 'roles_considered',
  // notes
  general_notes: 'general_notes', notes: 'general_notes', comments: 'general_notes', 'general notes': 'general_notes',
  // tas
  tas: 'tas',
  // tss
  tss: 'tss',
  // source
  source: 'source',
  source_other: 'source_other', 'source other': 'source_other', 'other source': 'source_other',
  // agency
  agency_name: 'agency_name', agency: 'agency_name', 'agency name': 'agency_name',
  // stage
  stage: 'stage', status: 'stage', 'pipeline stage': 'stage',
};

const VALID_STAGES = ['Screened', 'Shortlisted', 'Interviewed', 'Offer', 'Hired', 'Rejected', 'Withdrawn'];

function parseCSV(text) {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const rows = [];

  for (const line of lines) {
    if (!line.trim()) continue;
    const row = [];
    let inQuotes = false;
    let cell = '';
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') { cell += '"'; i++; }
        else { inQuotes = !inQuotes; }
      } else if (ch === ',' && !inQuotes) {
        row.push(cell.trim());
        cell = '';
      } else {
        cell += ch;
      }
    }
    row.push(cell.trim());
    rows.push(row);
  }
  return rows;
}

function mapHeaders(headerRow) {
  return headerRow.map(h => {
    const key = h.toLowerCase().trim().replace(/[^a-z0-9 _]/g, '').trim();
    return ALIASES[key] || null; // null = unknown column (will be ignored or stored as custom)
  });
}

// POST /api/import/preview — parse CSV, return preview rows
router.post('/preview', (req, res) => {
  try {
    const { csv } = req.body;
    if (!csv) return res.status(400).json({ error: 'No CSV content provided' });

    const rows = parseCSV(csv);
    if (rows.length < 2) return res.status(400).json({ error: 'CSV must have a header row and at least one data row' });

    const [headerRow, ...dataRows] = rows;
    const mappedHeaders = mapHeaders(headerRow);

    // Show first 5 rows as preview
    const preview = dataRows.slice(0, 5).map(row => {
      const obj = {};
      headerRow.forEach((orig, i) => {
        const mapped = mappedHeaders[i];
        obj[orig] = { value: row[i] || '', mapped_to: mapped || '(ignored)' };
      });
      return obj;
    });

    const unmapped = headerRow.filter((_, i) => !mappedHeaders[i]);
    const mapped = headerRow.filter((_, i) => mappedHeaders[i]);

    res.json({
      total_rows: dataRows.filter(r => r.some(c => c)).length,
      headers: headerRow,
      mapped_headers: mapped,
      unmapped_headers: unmapped,
      mapped_fields: mappedHeaders,
      preview,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/import/run — actually import the CSV
router.post('/run', (req, res) => {
  try {
    const { csv, overwrite_stage } = req.body;
    if (!csv) return res.status(400).json({ error: 'No CSV content provided' });

    const rows = parseCSV(csv);
    if (rows.length < 2) return res.status(400).json({ error: 'CSV must have a header row and at least one data row' });

    const [headerRow, ...dataRows] = rows;
    const mappedHeaders = mapHeaders(headerRow);

    const insert = db.prepare(`
      INSERT INTO candidates (name, email, linkedin_url, gender, race, location, willing_to_relocate,
        education, years_experience, current_company, reason_for_leaving, notice_period,
        current_salary, benefits, salary_expectation, business_unit, roles_considered,
        general_notes, tas, tss, source, source_other, agency_name, stage)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertStageHistory = db.prepare(
      'INSERT INTO candidate_stage_history (candidate_id, stage, note) VALUES (?, ?, ?)'
    );

    let imported = 0;
    let skipped = 0;
    const errors = [];

    const importAll = db.transaction(() => {
      for (const row of dataRows) {
        if (!row.some(c => c)) continue; // skip blank rows

        const data = {};
        mappedHeaders.forEach((field, i) => {
          if (field) data[field] = row[i]?.trim() || '';
        });

        if (!data.name) { skipped++; errors.push(`Row skipped — no candidate name: "${row.join(',').slice(0, 60)}"`); continue; }

        const stage = VALID_STAGES.includes(data.stage) ? data.stage : 'Screened';
        const currentSalary = data.current_salary ? parseInt(data.current_salary.replace(/[^0-9]/g, '')) || null : null;
        const salaryExpect = data.salary_expectation ? parseInt(data.salary_expectation.replace(/[^0-9]/g, '')) || null : null;
        const benefits = data.benefits || null;

        try {
          const result = insert.run(
            data.name, data.email || null, data.linkedin_url || null,
            data.gender || null, data.race || null, data.location || null,
            data.willing_to_relocate || null, data.education || null,
            data.years_experience || null, data.current_company || null,
            data.reason_for_leaving || null, data.notice_period || null,
            currentSalary, benefits, salaryExpect,
            data.business_unit || null, data.roles_considered || null,
            data.general_notes || null, data.tas || null, data.tss || null,
            data.source || null, data.source_other || null, data.agency_name || null,
            stage
          );
          insertStageHistory.run(result.lastInsertRowid, stage, 'Imported from CSV');
          imported++;
        } catch (err) {
          skipped++;
          errors.push(`"${data.name}": ${err.message}`);
        }
      }
    });

    importAll();

    res.json({ imported, skipped, errors: errors.slice(0, 20) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
