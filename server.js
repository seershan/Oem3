const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { parseExcelFiles, buildExportWorkbookBuffer } = require('./utils/excelParser');
const { getDataSource } = require('./adapters/dataSourceAdapter');

const app = express();
const PORT = process.env.PORT || 3000;
const DEFAULT_OEM_DATA_DIR = path.resolve(__dirname, '..', 'oem-data');

app.use(cors());
app.use(express.json({ limit: '50mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }
});

const sseClients = new Set();

app.get('/api/oem/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  sseClients.add(res);
  req.on('close', () => sseClients.delete(res));
});

let watchTimer = null;
if (fs.existsSync(DEFAULT_OEM_DATA_DIR)) {
  fs.watch(DEFAULT_OEM_DATA_DIR, { recursive: true }, (_eventType, filename) => {
    if (!filename || !/\.(xlsx|xls)$/i.test(filename) || filename.includes('~$')) return;
    clearTimeout(watchTimer);
    watchTimer = setTimeout(() => {
      for (const client of sseClients) {
        client.write(`event: data-updated\ndata: ${JSON.stringify({ filename })}\n\n`);
      }
    }, 500);
  });
}

app.get('/', (_req, res) => {
  res.send('OEM Comparator API is running. Open the Angular app at http://localhost:4200');
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', defaultOemDataDir: DEFAULT_OEM_DATA_DIR });
});

app.post('/api/oem/upload', upload.array('files'), (req, res) => {
  try {
    const files = req.files || [];
    const relativePaths = req.body.relativePaths ? JSON.parse(req.body.relativePaths) : [];
    const descriptionColumn = req.body.descriptionColumn || 'Description';
    const similarityThreshold = Number(req.body.similarityThreshold ?? 0.75);

    const fileItems = files
      .filter((f) => /\.(xlsx|xls)$/i.test(f.originalname) && !f.originalname.startsWith('~$'))
      .map((f, idx) => ({
        buffer: f.buffer,
        fileName: f.originalname,
        relativePath: relativePaths[idx] || f.originalname
      }));

    if (!fileItems.length) {
      return res.status(400).json({ message: 'No valid .xlsx or .xls files found.' });
    }

    res.json(parseExcelFiles(fileItems, descriptionColumn, similarityThreshold));
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ message: 'Failed to process uploaded Excel files.' });
  }
});

app.post('/api/oem/scan-path', async (req, res) => {
  try {
    const sourceType = req.body.dataSource || 'excel';
    const adapter = getDataSource(sourceType, DEFAULT_OEM_DATA_DIR);
    const result = await adapter.fetchComparison({
      folderPath: (req.body.folderPath || '').trim(),
      descriptionColumn: req.body.descriptionColumn || 'Description',
      similarityThreshold: Number(req.body.similarityThreshold ?? 0.75)
    });
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || 'Failed to load OEM data.' });
  }
});

app.post('/api/oem/export', (req, res) => {
  try {
    const groups = req.body.groups || [];
    if (!groups.length) return res.status(400).json({ message: 'No groups to export.' });

    const buffer = buildExportWorkbookBuffer(groups);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="oem-parameter-comparison.xlsx"');
    res.send(buffer);
  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ message: 'Failed to generate Excel export.' });
  }
});

app.listen(PORT, () => {
  console.log(`OEM Comparator backend running at http://localhost:${PORT}`);
  console.log(`Watching OEM data folder: ${DEFAULT_OEM_DATA_DIR}`);
});
