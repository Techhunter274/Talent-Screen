const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDB } = require('./db');

const candidatesRouter = require('./routes/candidates');
const fieldsRouter = require('./routes/fields');
const reportsRouter = require('./routes/reports');
const importRouter = require('./routes/import');
const cvRouter = require('./routes/cv');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// API routes
app.use('/api/candidates', candidatesRouter);
app.use('/api/fields', fieldsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/import', importRouter);
app.use('/api/cv', cvRouter);

// Health check with DB status
app.get('/api/health', (req, res) => {
  try {
    const { db } = require('./db');
    const count = db.prepare('SELECT COUNT(*) as c FROM candidates').get();
    res.json({ status: 'ok', candidates: count.c, timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// Serve static files in production
const clientDist = path.join(__dirname, 'client/dist');
app.use(express.static(clientDist));
app.use((req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  const fs = require('fs');
  const indexPath = path.join(clientDist, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).send('Frontend not built. Run: npm run build');
  }
});

initDB();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚀 TalentScreen running on http://localhost:${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/api/health\n`);
});
