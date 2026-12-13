// Senha de acesso opcional (HTTP Basic). Sem ACCESS_PASSWORD o app fica aberto, como no seu computador.
// O usuário digitado é ignorado: só a senha importa.
import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (s) => createHash('sha256').update(s).digest();

export function isAuthorized(authHeader, password) {
  if (!password) return true;
  const m = /^Basic\s+(.+)$/i.exec(authHeader || '');
  if (!m) return false;
  const decoded = Buffer.from(m[1], 'base64').toString('utf8');
  const i = decoded.indexOf(':');
  if (i < 0) return false;
  // Compara os hashes: tamanho fixo e tempo constante, sem revelar quantas letras acertou.
  return timingSafeEqual(digest(decoded.slice(i + 1)), digest(password));
}
