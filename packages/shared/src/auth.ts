/**
 * Regras de identificação de login.
 * Integrantes (menores) podem não ter e-mail: entram com "nome de usuário",
 * convertido internamente para `usuario@<domínio de login>`.
 * Líderes podem entrar com e-mail real (permite recuperação de senha por e-mail).
 */
import { DEFAULT_LOGIN_DOMAIN } from './constants';

export const USERNAME_RE = /^[a-z0-9._-]{3,40}$/;

export function normalizeUsername(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._-]/g, '');
}

/** Sugere um nome de usuário a partir do nome completo: "joao.silva". */
export function suggestUsername(fullName: string): string {
  const parts = normalizeUsername(fullName).split('.').filter(Boolean);
  if (parts.length === 0) return '';
  const first = parts[0]!;
  const last = parts.length > 1 ? parts[parts.length - 1]! : '';
  return [first, last].filter(Boolean).join('.').slice(0, 40);
}

export function usernameToEmail(username: string, domain: string = DEFAULT_LOGIN_DOMAIN): string {
  return `${normalizeUsername(username)}@${domain}`;
}

/** Converte o identificador digitado no login (e-mail ou usuário) em e-mail. */
export function loginIdentifierToEmail(identifier: string, domain: string = DEFAULT_LOGIN_DOMAIN): string {
  const value = identifier.trim().toLowerCase();
  return value.includes('@') ? value : usernameToEmail(value, domain);
}

export function isSyntheticEmail(email: string | null | undefined, domain: string = DEFAULT_LOGIN_DOMAIN): boolean {
  return !!email && email.toLowerCase().endsWith(`@${domain}`);
}

/** Regras de senha (iguais às configuradas no Supabase Auth). */
export function passwordIssues(password: string): string[] {
  const issues: string[] = [];
  if (password.length < 8) issues.push('ter ao menos 8 caracteres');
  if (!/[a-zA-Z]/.test(password)) issues.push('conter letras');
  if (!/\d/.test(password)) issues.push('conter números');
  return issues;
}

/** Gera senha temporária legível (sem caracteres ambíguos). */
export function generateTemporaryPassword(random: () => number = Math.random): string {
  const letters = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const pick = (s: string) => s[Math.floor(random() * s.length)]!;
  const word = Array.from({ length: 6 }, () => pick(letters)).join('');
  const nums = Array.from({ length: 4 }, () => pick(digits)).join('');
  return `${word.charAt(0).toUpperCase()}${word.slice(1)}-${nums}`;
}
