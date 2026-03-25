const express = require('express');
const router = express.Router();
const { db } = require('../db');
const multer = require('multer');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

const ALIASES = {
  name: 'name', candidate_name: 'name', 'candidate name': 'name', full_name: 'name', 'full name': 'name',
  email: 'email', email_address: 'email', 'email address': 'email',
  linkedin: 'linkedin_url', linkedin_url: 'linkedin_url', 'linkedin url': 'linkedin_url',
  gender: 'gender',
  race: 'race', ethnicity: 'race',
  location: 'location', province: 'location', 'current location': 'location', 'province of residence': 'location',
  willing_to_relocate: 'willing_to_relocate', relocate: 'willing_to_relocate', 'willing to relocate': 'willing_to_relocate',
  education: 'education', 'highest education': 'education', 'level of education': 'education', 'highest level of education': 'education',
  years_experience: 'years_experience', experience: 'years_experience', 'years of experience': 'years_experience', 'years experience': 'years_experience',
  current_company: 'current_company', company: 'current_company', employer: 'current_company', 'current employer': 'current_company', 'current company': 'current_company',
  reason_for_leaving: 'reason_for_leaving', reason: 'reason_for_leaving', 'reason for leaving': 'reason_for_leaving', motivation: 'reason_for_leaving',
  notice_period: 'notice_period', notice: 'notice_period', 'notice period': 'notice_period',
  current_salary: 'current_salary', salary: 'current_salary', 'current salary': 'current_salary', 'current annual salary': 'current_salary',
  benefits: 'benefits',
  salary_expectation: 'salary_expectation', 'salary expectation': 'salary_expectation', expected_salary: 'salary_expectation', 'expected salary': 'salary_expectation', 'salary expectations': 'salary_expectation',
  business_unit: 'business_unit', 'business unit': 'business_unit', bu: 'business_unit', department: 'business_unit',
  roles_considered: 'roles_considered', role: 'roles_considered', roles: 'roles_considered', 'roles considered': 'roles_considered', position: 'roles_considered',
  general_notes: 'general_notes', notes: 'general_notes', comments: 'general_notes', 'general notes': 'general_notes',
  tas: 'tas', tss: 'tss',
  source: 'source',
  source_other: 'source_other', 'source other': 'source_other',
  agency_name: 'agency_name', agency: 'agency_name', 'agency name': 'agency_name',
  stage: 'stage', status: 'stage', 'pipeline stage': 'stage',
};

const VALID_STAGES = ['Screened', 'Shortlisted', 'Interviewed', 'Offer', 'Hired', 'Rejected', 'Withdrawn'];

function parseCSV(text) {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const rows = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    const row = [];
    let inQuotes = false, cell = '';
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') { cell += '"'; i++; }
        else { inQuotes = !inQuotes; }
      } else if (ch === ',' && !inQuotes) {
        row.push(cell.trim()); cell = '';
      } else { cell += ch; }
    }
    row.push(cell.trim());
    rows.push(row);
  }
  return rows;
}

function parseXLSX(buffer) {
  const XLSX = require('xlsx');
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const json = XLSX.utils.sheet_to_json(sheet, { defval: '' });
  if (!json.length) return [];
  // Convert to rows format: first row = headers
  const headers = Object.keys(json[0]);
  const rows = [headers, ...json.map(row => headers.map(h => String(row[h] ?? '')))];
  return rows;
}

function mapHeaders(headerRow) {
  return headerRow.map(h => {
    const key = h.toLowerCase().trim().replace(/[^a-z0-9 _]/g, '').trim();
    return ALIASES[key] || null;
  });
}

function processRows(rows) {
  const [headerRow, ...dataRows] = rows;
  const mappedHeaders = mapHeaders(headerRow);
  return { headerRow, dataRows: dataRows.filter(r => r.some(c => c)), mappedHeaders };
}

function importRows(headerRow, dataRows, mappedHeaders) {
  const insert = db.prepare(`
    INSERT INTO candidates (name, email, linkedin_url, gender, race, location, willing_to_relocate,
      education, years_experience, current_company, reason_for_leaving, notice_period,
      current_salary, benefits, salary_expectation, business_unit, roles_considered,
      general_notes, tas, tss, source, source_other, agency_name, stage)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertStage = db.prepare('INSERT INTO candidate_stage_history (candidate_id, stage, note) VALUES (?, ?, ?)');

  let imported = 0, skipped = 0;
  const errors = [];

  const run = db.transaction(() => {
    for (const row of dataRows) {
      if (!row.some(c => c)) continue;
      const data = {};
      mappedHeaders.forEach((field, i) => { if (field) data[field] = row[i]?.toString().trim() || ''; });
      if (!data.name) { skipped++; errors.push(`Skipped row — no name: "${row.slice(0, 3).join(', ')}"`); continue; }
      const stage = VALID_STAGES.includes(data.stage) ? data.stage : 'Screened';
      const cleanNum = v => v ? parseInt(v.toString().replace(/[^0-9]/g, '')) || null : null;
      try {
        const result = insert.run(
          data.name, data.email || null, data.linkedin_url || null,
          data.gender || null, data.race || null, data.location || null,
          data.willing_to_relocate || null, data.education || null,
          data.years_experience || null, data.current_company || null,
          data.reason_for_leaving || null, data.notice_period || null,
          cleanNum(data.current_salary), data.benefits || null, cleanNum(data.salary_expectation),
          data.business_unit || null, data.roles_considered || null, data.general_notes || null,
          data.tas || null, data.tss || null, data.source || null,
          data.source_other || null, data.agency_name || null, stage
        );
        insertStage.run(result.lastInsertRowid, stage, 'Imported from file');
        imported++;
      } catch (err) {
        skipped++;
        errors.push(`"${data.name}": ${err.message}`);
      }
    }
  });
  run();
  return { imported, skipped, errors: errors.slice(0, 20) };
}

// POST /api/import/preview — supports CSV text body or file upload
router.post('/preview', upload.single('file'), (req, res) => {
  try {
    let rows;
    if (req.file) {
      const name = req.file.originalname.toLowerCase();
      if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
        rows = parseXLSX(req.file.buffer);
      } else {
        rows = parseCSV(req.file.buffer.toString('utf8'));
      }
    } else if (req.body.csv) {
      rows = parseCSV(req.body.csv);
    } else {
      return res.status(400).json({ error: 'No file or CSV content provided' });
    }

    if (rows.length < 2) return res.status(400).json({ error: 'File must have a header row and at least one data row' });

    const { headerRow, dataRows, mappedHeaders } = processRows(rows);
    const preview = dataRows.slice(0, 5).map(row => {
      const obj = {};
      headerRow.forEach((orig, i) => { obj[orig] = { value: row[i] || '', mapped_to: mappedHeaders[i] || '(ignored)' }; });
      return obj;
    });

    res.json({
      total_rows: dataRows.length,
      headers: headerRow,
      mapped_headers: headerRow.filter((_, i) => mappedHeaders[i]),
      unmapped_headers: headerRow.filter((_, i) => !mappedHeaders[i]),
      mapped_fields: mappedHeaders,
      preview,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/import/run — supports file upload or CSV text body
router.post('/run', upload.single('file'), (req, res) => {
  try {
    let rows;
    if (req.file) {
      const name = req.file.originalname.toLowerCase();
      if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
        rows = parseXLSX(req.file.buffer);
      } else {
        rows = parseCSV(req.file.buffer.toString('utf8'));
      }
    } else if (req.body.csv) {
      rows = parseCSV(req.body.csv);
    } else {
      return res.status(400).json({ error: 'No file or CSV content provided' });
    }

    if (rows.length < 2) return res.status(400).json({ error: 'File must have a header row and at least one data row' });
    const { headerRow, dataRows, mappedHeaders } = processRows(rows);
    const result = importRows(headerRow, dataRows, mappedHeaders);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
