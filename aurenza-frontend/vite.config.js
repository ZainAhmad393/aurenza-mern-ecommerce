import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, '../aurenza-backend');
const backendEntry = path.join(backendDir, 'src/devServer.js');

function probePort(host, port, timeoutMs = 350) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    const done = (ok) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

async function waitForPort(host, port, maxWaitMs = 5000) {
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    if (await probePort(host, port, 250)) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
}

function aurenzaAutoBackendPlugin(targetUrl) {
  let child = null;
  let readyPromise = null;

  return {
    name: 'aurenza-auto-backend',
    apply: 'serve',
    configureServer(server) {
      if (process.env.VITE_AUTO_BACKEND === 'false' || !fs.existsSync(backendEntry)) {
        return;
      }

      const parsed = new URL(targetUrl);
      const host = parsed.hostname === 'localhost' ? '127.0.0.1' : parsed.hostname;
      const port = Number(parsed.port) || 5000;

      const ensureBackend = async () => {
        if (await probePort(host, port)) return true;
        if (!child) {
          child = spawn(process.execPath, [backendEntry], {
            cwd: backendDir,
            env: { ...process.env, PORT: String(port) },
            stdio: ['ignore', 'pipe', 'pipe'],
          });
          child.stdout?.on('data', (chunk) => {
            const msg = chunk.toString().trim();
            if (msg) console.log(`[aurenza-backend] ${msg}`);
          });
          child.stderr?.on('data', (chunk) => {
            const msg = chunk.toString().trim();
            if (msg) console.error(`[aurenza-backend] ${msg}`);
          });
          child.once('exit', () => {
            child = null;
            readyPromise = null;
          });
        }
        return waitForPort(host, port, 5000);
      };

      readyPromise = ensureBackend();

      const stopChild = () => {
        if (child && !child.killed) {
          child.kill();
          child = null;
        }
      };

      server.httpServer?.once('close', stopChild);
      process.once('exit', stopChild);

      server.middlewares.use('/api', async (_req, _res, next) => {
        try {
          if (readyPromise) await readyPromise;
        } catch {
          // pass through to proxy
        }
        next();
      });
    },
  };
}

const proxyTarget = process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:5000';

export default defineConfig({
  plugins: [react(), aurenzaAutoBackendPlugin(proxyTarget)],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: proxyTarget,
        changeOrigin: true,
      },
    },
  },
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-motion': ['framer-motion'],
          'vendor-icons': ['lucide-react'],
          'vendor-recharts': ['recharts'],
          'vendor-vision': ['@mediapipe/tasks-vision'],
        },
      },
    },
  },
});
