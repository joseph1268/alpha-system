import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * Responsividade: cada tela é aberta em celular, tablet e desktop, verifica-se que
 * não há rolagem horizontal e salva-se uma captura em docs/screenshots.
 */
const VIEWPORTS = [
  { name: 'celular', width: 390, height: 844 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'desktop', width: 1440, height: 900 },
] as const;

const LEADER_PAGES = ['/dashboard', '/missoes', '/mural', '/conquistas', '/configuracoes?aba=unidade', '/notificacoes', '/avaliacoes', '/ranking?periodo=geral', '/agenda', '/integrantes', '/relatorios?tipo=avaliacao-mensal&periodo=mes&mes=2026-11'];
const OUT = join(__dirname, '..', '..', '..', 'docs', 'screenshots');

async function login(page: Page) {
  const { email, password } = JSON.parse(readFileSync(join(__dirname, '.state', 'leader.json'), 'utf8'));
  await page.goto('/login');
  await page.getByLabel('Usuário ou e-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
}

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'a página não deve rolar na horizontal').toBeLessThanOrEqual(1);
}

for (const vp of VIEWPORTS) {
  test(`telas em ${vp.name}`, async ({ page }) => {
    mkdirSync(OUT, { recursive: true });
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/login');
    await noHorizontalScroll(page);
    await page.screenshot({ path: join(OUT, `${vp.name}-login.png`) });
    await login(page);
    for (const path of LEADER_PAGES) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await noHorizontalScroll(page);
      const slug = path.split('?')[0]!.replace(/\//g, '') || 'home';
      await page.screenshot({ path: join(OUT, `${vp.name}-${slug}.png`), fullPage: vp.name !== 'desktop' ? false : true });
    }
  });
}
