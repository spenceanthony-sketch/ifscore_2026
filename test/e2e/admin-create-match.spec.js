const { test, expect } = require('@playwright/test');

const runId = `${Date.now()}-${process.pid}`;
const homeTeam = `E2E Casa ${runId}`;
const awayTeam = `E2E Visitante ${runId}`;

test('administrador entra e cria uma partida pela interface', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Entrar' }).click();
  await page.getByLabel('E-mail').fill('demo@ifscore.com');
  await page.getByLabel('Senha').fill('123456');
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page.getByRole('heading', { name: 'Área administrativa protegida' })).toBeVisible();
  await page.getByLabel('Time da casa').fill(homeTeam);
  await page.getByLabel('Time visitante').fill(awayTeam);
  await page.getByLabel('Data da partida').fill('2026-11-28');
  await page.getByRole('button', { name: 'Salvar partida' }).click();

  await expect(page.getByText('Partida e arquivo cadastrados com sucesso.')).toBeVisible();
  await page.getByRole('link', { name: 'Placar' }).click();
  await expect(page.getByText(homeTeam)).toBeVisible();
  await expect(page.getByText(awayTeam)).toBeVisible();

  await page.evaluate(async ({ homeTeam }) => {
    const token = localStorage.getItem('ifscore_token');
    const matches = await (await fetch('/api/matches')).json();
    const match = matches.find(item => item.time_casa === homeTeam);
    if (match) await fetch(`/api/matches/${match.id_jogo}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
  }, { homeTeam });
});
