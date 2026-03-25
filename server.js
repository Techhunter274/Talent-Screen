const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDB } = require('./db');

const candidatesRouter = require('./routes/candidates');
const fieldsRouter = require('./routes/fields');
const reportsRouter = require('./routes/reports');
const importRouter = require('./routes/import');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// API routes
app.use('/api/candidates', candidatesRouter);
app.use('/api/fields', fieldsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/import', importRouter);

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// Serve static files in production (after build)
const clientDist = path.join(__dirname, 'client/dist');
app.use(express.static(clientDist));
app.get(/^(?!\/api).*/, (req, res) => {
  const indexPath = path.join(clientDist, 'index.html');
  const fs = require('fs');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).send('Please run: npm run build');
  }
});

// Init DB and start server
initDB();

app.listen(PORT, () => {
  console.log(`\n🚀 TalentScreen running on http://localhost:${PORT}`);
  console.log(`   API: http://localhost:${PORT}/api/health\n`);
});
