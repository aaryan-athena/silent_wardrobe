import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp, db } from './app.js';
import { seed, DEMO } from './seed.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, '..', 'dist');

// First run: load the demo boutique so the platform is explorable straight away.
if (process.env.SEED_DEMO !== 'false' && db.prepare('SELECT COUNT(*) n FROM boutiques').get().n === 0) {
  seed(db);
  console.log(`[silent-closet] Demo data loaded — studio: ${DEMO.email} / ${DEMO.password} · client: /p/${DEMO.clientToken} (PIN ${DEMO.clientPin})`);
}

const app = createApp();

if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false, maxAge: '1h' }));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

const port = Number(process.env.PORT || 3001);
app.listen(port, () => console.log(`[silent-closet] API listening on http://localhost:${port}`));
