
const express = require('express');
const router = express.Router();
const multer = require('multer');
const { db } = require('../db');
const fetch = require('node-fetch');

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword'];
    if (allowed.includes(file.mimetype) || file.originalname.match(/\.(pdf|docx|doc)$/i)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and Word documents are accepted'));
    }
  }
});

async function extractTextFromPDF(buffer) {
  try {
    const pdfParse = require('pdf-parse');
    const data = await pdfParse(buffer);
    return data.text;
  } catch (err) {
    throw new Error('Failed to extract text from PDF: ' + err.message);
  }
}

async function extractTextFromWord(buffer) {
  try {
    const mammoth = require('mammoth');
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  } catch (err) {
    throw new Error('Failed to extract text from Word document: ' + err.message);
  }
}

async function parseWithClaude(text) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return { error: 'ANTHROPIC_API_KEY not set — CV parsing unavailable. Set it in Railway Variables.' };
  }

  const prompt = `Extract candidate information from this CV/resume text. Return ONLY a valid JSON object with these exact keys (use empty string "" if not found):

{
  "name": "full name",
  "email": "email address",
  "linkedin_url": "linkedin URL if present",
  "gender": "",
  "race": "",
  "location": "city or province if mentioned",
  "current_company": "most recent employer",
  "years_experience": "estimate like '3-4 years' based on work history",
  "education": "highest qualification like Bachelor's Degree",
  "roles_considered": "job title(s) from CV",
  "reason_for_leaving": "",
  "notice_period": "",
  "current_salary": "",
  "salary_expectation": "",
  "general_notes": "brief 1-2 sentence summary of the candidate's profile"
}

CV TEXT:
${text.slice(0, 6000)}`;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1000,
        messages: [{ role: 'user', content: prompt }]
      })
    });

    const data = await response.json();
    if (data.error) throw new Error(data.error.message);

    const content = data.content[0].text.trim();
    const jsonStr = content.replace(/^```json?\s*/i, '').replace(/\s*```$/, '').trim();
    return JSON.parse(jsonStr);
  } catch (err) {
    console.error('Claude API error:', err.message);
    return { error: 'AI parsing failed: ' + err.message };
  }
}

// POST /api/cv/parse — extract and parse CV, return populated fields
router.post('/parse', upload.single('cv'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const { mimetype, buffer, originalname } = req.file;
    let text = '';

    if (mimetype === 'application/pdf' || originalname.toLowerCase().endsWith('.pdf')) {
      text = await extractTextFromPDF(buffer);
    } else {
      text = await extractTextFromWord(buffer);
    }

    if (!text || text.trim().length < 20) {
      return res.status(400).json({ error: 'Could not extract readable text from this file' });
    }

    const parsed = await parseWithClaude(text);
    res.json({
      parsed,
      raw_text_length: text.length,
      filename: originalname
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/cv/attach/:candidateId — store CV file against a candidate
router.post('/attach/:candidateId', upload.single('cv'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const { originalname, mimetype, buffer } = req.file;
    const base64 = buffer.toString('base64');

    db.prepare(
      'INSERT INTO candidate_files (candidate_id, filename, mimetype, data) VALUES (?, ?, ?, ?)'
    ).run(req.params.candidateId, originalname, mimetype, base64);

    res.json({ message: 'CV attached successfully', filename: originalname });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/cv/files/:candidateId — list attached files
router.get('/files/:candidateId', (req, res) => {
  try {
    const files = db.prepare(
      'SELECT id, filename, mimetype, uploaded_at FROM candidate_files WHERE candidate_id = ? ORDER BY uploaded_at DESC'
    ).all(req.params.candidateId);
    res.json(files);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/cv/download/:fileId — download a file
router.get('/download/:fileId', (req, res) => {
  try {
    const file = db.prepare('SELECT * FROM candidate_files WHERE id = ?').get(req.params.fileId);
    if (!file) return res.status(404).json({ error: 'File not found' });
    const buffer = Buffer.from(file.data, 'base64');
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    res.setHeader('Content-Type', file.mimetype || 'application/octet-stream');
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/cv/files/:fileId
router.delete('/files/:fileId', (req, res) => {
  try {
    db.prepare('DELETE FROM candidate_files WHERE id = ?').run(req.params.fileId);
    res.json({ message: 'File deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
