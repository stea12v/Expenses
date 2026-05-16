import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  const publicPath = path.resolve(__dirname, 'public');
  const distPath = path.resolve(__dirname, 'dist');

  // 1. Force serve PWA core assets with strict MIME types and NO fallback to HTML.
  app.use((req, res, next) => {
    const pwaFiles = [
      'manifest.json', 
      'service-worker.js', 
      '192x192.png', 
      '512x512.png', 
      '192x192.png',
      'Background-login2.jpg'
    ];
    
    const fileName = path.basename(req.path);
    const isPwaFile = pwaFiles.includes(fileName) || req.path.endsWith('.webmanifest');

    if (isPwaFile) {
      const targetFile = (fileName === 'manifest.webmanifest' || fileName === '') ? 'manifest.json' : fileName;
      
      const searchPaths = [
        path.join(process.cwd(), 'dist', targetFile),
        path.join(process.cwd(), 'public', targetFile),
        path.join(process.cwd(), 'dist', 'icons', targetFile),
        path.join(process.cwd(), 'public', 'icons', targetFile)
      ];

      let foundPath = null;
      for (const p of searchPaths) {
        if (fs.existsSync(p)) {
          foundPath = path.resolve(p);
          break;
        }
      }

      if (foundPath) {
        // Set explicit content types
        if (targetFile.endsWith('.json') || targetFile.endsWith('.webmanifest')) {
          res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
        } else if (targetFile.endsWith('.png')) {
          res.setHeader('Content-Type', 'image/png');
        } else if (targetFile.endsWith('.js')) {
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        } else if (targetFile.endsWith('.svg')) {
          res.setHeader('Content-Type', 'image/svg+xml');
        }

        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
        res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
        res.setHeader('X-Content-Type-Options', 'nosniff');

        if (req.method === 'HEAD' || req.method === 'OPTIONS') {
          return res.status(200).end();
        }

        return res.status(200).sendFile(foundPath);
      } else {
        // Stop SPA fallback for PWA specific requests
        return res.status(404).type('text/plain').send(`PWA file ${targetFile} not found.`);
      }
    }
    next();
  });

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production: serve dist
    app.use(express.static(distPath, { index: false }));
    app.use(express.static(publicPath, { index: false }));

    // SPA Fallback
    app.get('*', (req, res) => {
      const url = req.path;
      // Never send index.html for missing assets
      if (url.includes('.') && !url.endsWith('.html')) {
        return res.status(404).type('text/plain').send('Resource not found');
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
