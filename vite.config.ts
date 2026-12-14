import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {execFileSync} from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'dev-zip-download',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const urlPath = (req.url || '').split('?')[0];
            if (urlPath !== '/kox-v1-source.zip' && urlPath !== '/kox-v1-dist.zip') {
              return next();
            }

            const isDist = urlPath === '/kox-v1-dist.zip';
            const outFile = path.join(
              os.tmpdir(),
              isDist ? 'kox-v1-dist.zip' : 'kox-v1-source.zip'
            );

            try {
              if (isDist) {
                const distDir = path.resolve(__dirname, 'dist');
                if (!fs.existsSync(path.join(distDir, 'index.html'))) {
                  execFileSync('npx', ['vite', 'build'], {cwd: __dirname, stdio: 'ignore'});
                }
                const pyScript = [
                  'import os, sys, zipfile',
                  'src, out = sys.argv[1], sys.argv[2]',
                  'with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zf:',
                  '    for r, _, files in os.walk(src):',
                  '        for f in files:',
                  '            p = os.path.join(r, f)',
                  '            zf.write(p, os.path.relpath(p, src))',
                ].join('\n');
                execFileSync('python3', ['-c', pyScript, distDir, outFile]);
              } else {
                const pyScript = [
                  'import os, sys, zipfile',
                  'src, out = sys.argv[1], sys.argv[2]',
                  'skip = {"node_modules", "dist", ".git"}',
                  'with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zf:',
                  '    for r, dirs, files in os.walk(src):',
                  '        dirs[:] = [d for d in dirs if d not in skip]',
                  '        for f in files:',
                  '            p = os.path.join(r, f)',
                  '            zf.write(p, os.path.relpath(p, src))',
                ].join('\n');
                execFileSync('python3', ['-c', pyScript, __dirname, outFile]);
              }

              const buf = fs.readFileSync(outFile);
              const fileName = isDist ? 'kox-v1-github-pages-dist.zip' : 'kox-v1-source.zip';
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/zip');
              res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
              res.setHeader('Content-Length', String(buf.length));
              res.end(buf);
            } catch (err) {
              res.statusCode = 500;
              res.end(err instanceof Error ? err.message : 'ZIP creation failed');
            }
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
