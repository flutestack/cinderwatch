import express from 'express';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const indexFile = path.join(__dirname, 'index.html');
const mediaDir = path.join(__dirname, 'media');
const buildScript = path.join(__dirname, 'tools', 'build.py');

if (fs.existsSync(buildScript)) {
  try {
    execFileSync('python3', [buildScript], { cwd: __dirname, stdio: 'inherit' });
  } catch (err) {
    console.warn('[Cinderwatch] Build skipped on startup:', err && err.message);
  }
}

const app = express();
app.disable('x-powered-by');

app.use('/media', express.static(mediaDir, { dotfiles: 'ignore', fallthrough: false }));

app.get(['/', '/index.html'], (_req, res) => {
  res.sendFile(indexFile);
});

app.use((req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD') {
    return res.sendFile(indexFile);
  }
  return next();
});

const port = Number(process.env.PORT) || 3000;
const host = '0.0.0.0';

app.listen(port, host, () => {
  console.log(`Cinderwatch listening on http://${host}:${port}`);
});
