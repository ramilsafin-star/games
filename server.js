import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BLOCKED_ROOT_PATHS = new Set([
  '/server.js',
  '/server.test.js',
  '/package.json',
  '/package-lock.json',
  '/metadata.json',
]);

export function createApp(rootDir = __dirname) {
  const app = express();

  app.use((req, res, next) => {
    const reqPath = req.path;
    if (
      BLOCKED_ROOT_PATHS.has(reqPath) ||
      reqPath === '/node_modules' ||
      reqPath.startsWith('/node_modules/')
    ) {
      return res.status(404).send('Not Found');
    }
    next();
  });

  app.use(
    express.static(rootDir, {
      dotfiles: 'ignore',
      index: ['index.html'],
      redirect: true,
    })
  );

  return app;
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isDirectRun) {
  const PORT = Number(process.env.PORT) || 3000;
  const HOST = '0.0.0.0';
  const app = createApp();
  app.listen(PORT, HOST, () => {
    console.log(`Static portal server running at http://${HOST}:${PORT}`);
  });
}
