import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const leader = () => JSON.parse(readFileSync(join(__dirname, '.state', 'leader.json'), 'utf8')) as { email: string; password: string };

async function login(page: Page, identifier: string, password: string, expectSuccess = true) {
  await page.goto('/login');
  await page.getByLabel('Usuário ou e-mail').fill(identifier);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  if (expectSuccess) await page.waitForURL((u) => !u.pathname.startsWith('/login'));
}

test.describe.serial('fluxo principal', () => {
  let username = '';
  let tempPassword = '';
  const newPassword = 'Alcateia2026';

  test('bloqueia acesso sem login', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
    await login(page, 'ninguem@teste.local', 'SenhaErrada1', false);
    await expect(page.getByText('Usuário ou senha incorretos.')).toBeVisible();
  });

  test('líder cadastra integrante, cria acesso e finaliza avaliação', async ({ page }) => {
    const { email, password } = leader();
    await login(page, email, password);
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('heading', { name: /Painel|Dashboard|alcateia/i }).first()).toBeVisible();

    await page.goto('/integrantes/novo');
    await page.getByLabel('Nome completo').fill('Lucas Teste Ferreira');
    await page.getByLabel('Data de nascimento').fill('2013-03-15');
    await page.getByLabel('Data de entrada no clube').fill('2025-02-02');
    await page.getByLabel('Classe atual').selectOption('Amigo');
    await page.getByLabel('Telefone do responsável').fill('(11) 98888-1234');
    await page.getByRole('button', { name: 'Cadastrar integrante' }).click();
    await expect(page).toHaveURL(/\/integrantes\/[0-9a-f-]{36}$/);
    const memberId = page.url().split('/').pop()!;

    await page.getByRole('button', { name: 'Criar acesso' }).click();
    const cred = page.locator('p.font-mono');
    await expect(cred).toContainText('Senha temporária');
    const text = await cred.innerText();
    username = /Usuário:\s*(\S+)/.exec(text)![1]!;
    tempPassword = /Senha temporária:\s*(\S+)/.exec(text)![1]!;

    await page.goto(`/avaliacoes/lancar/${memberId}`);
    const groups = page.getByRole('radiogroup');
    await expect(groups).toHaveCount(8);
    // Finalizar sem preencher deve apontar as pendências
    await page.getByRole('button', { name: 'Finalizar' }).click();
    await expect(page.getByText(/Faltam 8 categoria/)).toBeVisible();
    for (let i = 0; i < 8; i++) {
      await groups.nth(i).getByRole('radio').nth(i === 2 ? 1 : 2).click();
    }
    const comments = page.locator('textarea[id^="comment-"]');
    for (let i = 0; i < 8; i++) await comments.nth(i).fill('Ótima participação nesta semana.');
    await expect(page.getByText('300', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Finalizar' }).click();
    await expect(page.getByText('Avaliação finalizada.')).toBeVisible();
    // Avaliação finalizada não pode ser relançada silenciosamente
    await page.goto(`/avaliacoes/lancar/${memberId}`);
    await expect(page).toHaveURL(/\/avaliacoes\/minhas\//);
    await expect(page.getByRole('link', { name: 'Solicitar correção' })).toBeVisible();
  });

  test('integrante troca a senha temporária e vê apenas os próprios dados', async ({ page }) => {
    await login(page, username, tempPassword);
    await expect(page).toHaveURL(/primeiro-acesso/);
    await page.getByLabel('Nova senha', { exact: true }).fill(newPassword);
    await page.getByLabel('Confirme a nova senha').fill(newPassword);
    await page.getByRole('button', { name: 'Criar minha senha' }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText(/MEU DESENVOLVIMENTO/i).first()).toBeVisible();
    await expect(page.getByText('300').first()).toBeVisible();

    // Áreas administrativas são bloqueadas no servidor
    await page.goto('/integrantes/novo');
    await expect(page).toHaveURL(/acesso=negado/);
    await page.goto('/relatorios');
    await expect(page).toHaveURL(/acesso=negado/);
    // Ranking não expõe dados pessoais
    await page.goto('/ranking');
    await expect(page.getByText('(11) 98888-1234')).toHaveCount(0);
  });

  test('líder publica agenda, missão e mural; relatório exporta PDF e Excel', async ({ page }) => {
    const { email, password } = leader();
    await login(page, email, password);
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto('/agenda/novo');
    await page.getByLabel('Nome do evento').fill('Acampamento de Teste');
    await page.getByLabel('Categoria').selectOption({ label: 'Acampamentos' });
    await page.getByLabel('Data').fill('2026-12-12');
    await page.getByLabel('Local').fill('Sítio Teste');
    await page.getByRole('button', { name: 'Criar evento' }).click();
    await expect(page.getByRole('heading', { name: 'Acampamento de Teste' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar evento' }).click();
    await page.getByLabel('Motivo do cancelamento').fill('Teste de cancelamento');
    await page.getByRole('dialog').getByRole('button', { name: 'Cancelar evento' }).click();
    await expect(page.getByText('Motivo: Teste de cancelamento')).toBeVisible();

    await page.goto('/missoes/nova');
    await page.getByLabel('Nome da missão').fill('Missão de Teste');
    await page.getByLabel('Descrição').fill('Descrição da missão de teste.');
    await page.getByLabel('Critério de conclusão').fill('Apresentar na reunião.');
    await page.getByText('Coletiva (toda a unidade)').click();
    await page.getByRole('button', { name: 'Criar missão' }).click();
    await expect(page.getByRole('heading', { name: 'Missão de Teste' })).toBeVisible();
    await page.getByRole('row', { name: /Lucas Teste Ferreira/ }).getByRole('button', { name: 'Cumpriu', exact: true }).click();
    await expect(page.getByRole('row', { name: /Lucas Teste Ferreira/ })).toContainText('Cumprida');

    await page.goto('/mural');
    await page.getByRole('button', { name: 'Nova publicação' }).click();
    await page.getByLabel('Título').fill('Aviso de Teste');
    await page.getByLabel('Texto').fill('Texto do aviso de teste.');
    await page.getByRole('button', { name: 'Publicar' }).click();
    await expect(page.getByRole('heading', { name: 'Aviso de Teste' })).toBeVisible();

    await page.goto('/relatorios?tipo=ranking&periodo=geral');
    await expect(page.getByRole('cell', { name: 'Lucas Teste Ferreira' })).toBeVisible();
    const [pdf] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar PDF' }).click()]);
    expect(pdf.suggestedFilename()).toMatch(/^alphas-ranking-.*\.pdf$/);
    const [xlsx] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar Excel' }).click()]);
    expect(xlsx.suggestedFilename()).toMatch(/\.xlsx$/);
  });

  test('integrante recebe notificações internas sem falso envio de push', async ({ page }) => {
    await login(page, username, newPassword);
    await page.goto('/notificacoes');
    await expect(page.getByText('Aviso de Teste').first()).toBeVisible();
    await expect(page.getByText(/push para o celular ainda não está configurado/)).toBeVisible();
  });
});
