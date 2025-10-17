import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs/promises';
import path from 'node:path';

const app = express();
app.use(cors());
const PORT = process.env.PORT || 5175;

app.get('/api/albums', async (_req, res) => {
  const p = path.resolve('data/albums.json');
  const json = await fs.readFile(p, 'utf8').catch(() => '[]');
  res.json(JSON.parse(json));
});

app.get('/api/csv', async (_req, res) => {
  const p = path.resolve('data/albums.csv');
  const csv = await fs.readFile(p, 'utf8').catch(() => '');
  res.header('Content-Type', 'text/csv');
  res.send(csv);
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
