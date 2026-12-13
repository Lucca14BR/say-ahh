// Versão que aparece em Configurações: o commit que está rodando. No Render vem de RENDER_GIT_COMMIT;
// no seu computador, do git. Sem nenhum dos dois, "dev".
import { execSync } from 'node:child_process';

const SHORT = /^[0-9a-f]{7,40}$/i;

const localGit = () => execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'], timeout: 2000 }).toString();

export function appVersion(env = process.env, git = localGit) {
  const fromEnv = String(env.RENDER_GIT_COMMIT || '').trim();
  if (SHORT.test(fromEnv)) return fromEnv.slice(0, 7);
  try {
    const local = String(git() || '').trim();
    if (SHORT.test(local)) return local.slice(0, 7);
  } catch { /* sem git */ }
  return 'dev';
}
