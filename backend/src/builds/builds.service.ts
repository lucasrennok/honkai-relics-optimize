import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = join(__dirname, '..', '..', '..');
const SCRIPT = join(ROOT, 'scripts', 'sync-builds.mjs');
const BUNDLED = join(ROOT, 'shared', 'builds.json');
const OUT = join(tmpdir(), 'honkairelics-builds.json');
const EVERY = 1000 * 60 * 60 * 12; // 12h

/**
 * Mantém as builds do Fribbels HSR Optimizer atualizadas no servidor:
 * roda scripts/sync-builds.mjs --remote a cada 12h e serve o último resultado bom.
 * Enquanto não sincroniza (ou se falhar), serve o shared/builds.json do repositório.
 */
@Injectable()
export class BuildsService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(BuildsService.name);
  private data: unknown = JSON.parse(readFileSync(BUNDLED, 'utf8'));
  private timer?: NodeJS.Timeout;
  private syncing = false;

  onModuleInit() {
    if (process.env.BUILDS_SYNC === 'off') return;
    void this.sync();
    this.timer = setInterval(() => void this.sync(), EVERY);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  get() {
    return this.data;
  }

  async sync() {
    if (this.syncing) return;
    this.syncing = true;
    try {
      await new Promise<void>((resolve, reject) =>
        execFile(process.execPath, [SCRIPT, '--remote', '--out', OUT], { timeout: 5 * 60 * 1000 }, (err, stdout) => {
          if (err) return reject(err);
          this.log.log(stdout.trim().split('\n').pop());
          resolve();
        }),
      );
      this.data = JSON.parse(readFileSync(OUT, 'utf8'));
    } catch (e) {
      this.log.warn(`Sincronização falhou, mantendo builds atuais: ${(e as Error).message}`);
    } finally {
      this.syncing = false;
    }
  }
}
