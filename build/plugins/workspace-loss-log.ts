/**
 * 20260913-chenweihua-开发态接收前端工作区丢失日志，追加写入 oa-web/logs/workspace-loss.log
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

const LOG_DIR = path.resolve(process.cwd(), 'logs');
const LOG_FILE = path.join(LOG_DIR, 'workspace-loss.log');

export function setupWorkspaceLossLogPlugin(): Plugin {
  return {
    name: 'workspace-loss-log',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0] || '';
        if (url !== '/__workspace_loss_log' || req.method !== 'POST') {
          next();
          return;
        }

        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          try {
            if (!fs.existsSync(LOG_DIR)) {
              fs.mkdirSync(LOG_DIR, { recursive: true });
            }
            const raw = Buffer.concat(chunks).toString('utf8');
            let pretty = raw;
            try {
              pretty = JSON.stringify(JSON.parse(raw), null, 2);
            } catch {
              /* keep raw */
            }
            const block = `\n======== ${new Date().toISOString()} ========\n${pretty}\n`;
            fs.appendFileSync(LOG_FILE, block, 'utf8');
            // eslint-disable-next-line no-console
            console.warn(`[workspace-loss-log] 已写入 ${LOG_FILE}`);
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, file: LOG_FILE }));
          } catch (e) {
            res.statusCode = 500;
            res.end(String(e));
          }
        });
      });
    }
  };
}
