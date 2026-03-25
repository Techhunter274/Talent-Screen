const express = require('express');
const router = express.Router();
const { db } = require('../db');

// GET active fields (for screening form)
router.get('/', (req, res) => {
  try {
    const fields = db.prepare('SELECT * FROM custom_fields WHERE active = 1 ORDER BY sort_order ASC, id ASC').all();
    fields.forEach(f => { if (f.options) try { f.options = JSON.parse(f.options); } catch {} });
    res.json(fields);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET all fields including inactive (admin view)
router.get('/all', (req, res) => {
  try {
    const fields = db.prepare('SELECT * FROM custom_fields ORDER BY sort_order ASC, id ASC').all();
    fields.forEach(f => { if (f.options) try { f.options = JSON.parse(f.options); } catch {} });
    res.json(fields);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create field
router.post('/', (req, res) => {
  try {
    const { field_label, field_type, options, required, sort_order } = req.body;
    if (!field_label || !field_label.trim()) return res.status(400).json({ error: 'Field label is required' });

    const field_key = field_label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') + '_' + Date.now();

    db.prepare(`
      INSERT INTO custom_fields (field_key, field_label, field_type, options, required, sort_order)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      field_key,
      field_label.trim(),
      field_type || 'text',
      options && options.length ? JSON.stringify(options) : null,
      required ? 1 : 0,
      sort_order || 99
    );

    res.json({ message: 'Field created successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT update field
router.put('/:id', (req, res) => {
  try {
    const { field_label, field_type, options, required, sort_order, active } = req.body;

    db.prepare(`
      UPDATE custom_fields SET field_label=?, field_type=?, options=?, required=?, sort_order=?, active=?
      WHERE id=?
    `).run(
      field_label,
      field_type,
      options && options.length ? JSON.stringify(options) : null,
      required ? 1 : 0,
      sort_order || 0,
      active !== undefined ? (active ? 1 : 0) : 1,
      req.params.id
    );

    res.json({ message: 'Field updated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE (soft delete) field
router.delete('/:id', (req, res) => {
  try {
    db.prepare('UPDATE custom_fields SET active = 0 WHERE id = ?').run(req.params.id);
    res.json({ message: 'Field deactivated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
