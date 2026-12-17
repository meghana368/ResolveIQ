import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { createApiRouter } from './server/routes';

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '2mb' }));

  app.use('/api', createApiRouter());

  app.get('/ResolveIQ.zip', (_req, res) => {
    const zipPath = path.resolve(process.cwd(), '.export', 'ResolveIQ.zip');
    res.download(zipPath, 'ResolveIQ.zip', (err) => {
      if (err && !res.headersSent) {
        res.status(404).json({ error: 'ResolveIQ.zip export archive not found.' });
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[ResolveIQ] Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[ResolveIQ] Fatal server startup error:', err);
  process.exit(1);
});
