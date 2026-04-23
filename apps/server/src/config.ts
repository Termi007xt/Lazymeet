import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..', '..', '..');

function resolveEnv(key: string, fallback: string): string {
  return process.env[key] || fallback;
}

function resolveDataDir(): string {
  const raw = resolveEnv('DATA_DIR', '../../data');
  if (path.isAbsolute(raw)) return raw;
  return path.resolve(__dirname, '..', '..', raw);
}

export const config = {
  appName: resolveEnv('APP_NAME', 'Lazymeet'),
  port: parseInt(resolveEnv('API_PORT', '3001'), 10),
  dataDir: resolveDataDir(),
  projectRoot,

  ffmpeg: {
    path: resolveEnv(
      'FFMPEG_PATH',
      'C:\\Users\\ADMIN\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-8.1-full_build\\bin'
    ),
  },

  worker: {
    url: resolveEnv('WORKER_URL', 'http://localhost:8321'),
  },

  ollama: {
    baseUrl: resolveEnv('OLLAMA_BASE_URL', 'http://localhost:11434'),
    model: resolveEnv('OLLAMA_MODEL', 'gemma4:e4b'),
    enabled: resolveEnv('OLLAMA_ENABLED', 'true') === 'true',
  },

  hfToken: resolveEnv('HF_TOKEN', ''),
  logLevel: resolveEnv('LOG_LEVEL', 'info'),
} as const;

// Derived paths
export const paths = {
  sessions: path.join(config.dataDir, 'sessions'),
  temp: path.join(config.dataDir, 'temp'),
  ffmpegBin: path.join(config.ffmpeg.path, 'ffmpeg.exe'),
  ffprobeBin: path.join(config.ffmpeg.path, 'ffprobe.exe'),
} as const;
