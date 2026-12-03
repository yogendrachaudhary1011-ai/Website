import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());

// Stub API endpoints referenced by client scripts so the static mirror runs cleanly
app.get('/api/counters', (_req, res) => {
  res.json({});
});

app.get('/api/region', (_req, res) => {
  res.json({});
});

app.get('/api/recent', (_req, res) => {
  res.json({ items: [] });
});

app.post('/api/presence', (_req, res) => {
  res.json({ off: true });
});

// Serve mirrored Cloudflare beacon script
app.use(
  '/static.cloudflareinsights.com',
  express.static(path.join(__dirname, 'static.cloudflareinsights.com'))
);

// Serve the mirrored site directly at root and under /codedshorts.com
const siteDir = path.join(__dirname, 'codedshorts.com');
app.use('/codedshorts.com', express.static(siteDir));
app.use(express.static(siteDir));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on http://0.0.0.0:${PORT}`);
});
