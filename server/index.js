// Production server: serves the built site from dist/ and the API from one Node process.
// Usage: npm run build && npm start
import express from 'express';
import path from 'node:path';
import { existsSync } from 'node:fs';
import app from './app.js';

const dist = path.resolve('dist');
if (!existsSync(dist)) {
  console.error('dist/ not found. Run "npm run build" first.');
  process.exit(1);
}

app.use(
  express.static(dist, {
    extensions: ['html'],
    setHeaders(res, file) {
      if (file.includes(`${path.sep}assets${path.sep}`)) res.set('Cache-Control', 'public, max-age=31536000, immutable');
    },
  }),
);
app.use((req, res) => res.status(404).sendFile(path.join(dist, '404.html')));

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`NoorGrid running on http://localhost:${port}`));
