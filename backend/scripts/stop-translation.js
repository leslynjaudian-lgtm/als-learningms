import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PID_FILE = path.resolve(__dirname, '../../translation-service/.nllb.pid');

if (fs.existsSync(PID_FILE)) {
  try {
    const pid = Number(fs.readFileSync(PID_FILE, 'utf8').trim());
    if (pid && !Number.isNaN(pid)) {
      try {
        process.kill(pid, 'SIGTERM');
        console.log(`[TranslationService] Stopped background NLLB-200 process (PID ${pid}).`);
      } catch {
        // process already exited
      }
    }
    fs.unlinkSync(PID_FILE);
  } catch {
    // ignore cleanup errors
  }
}
