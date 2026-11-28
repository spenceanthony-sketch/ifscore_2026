process.env.NODE_ENV = 'test';
process.env.EMAIL_ENABLED = 'false';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'segredo-de-teste-local';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const { app } = require('../../server');
const prisma = require('../../src/lib/prisma');

let adminToken;
let regularToken;
let regularUserId;
const suffix = `${Date.now()}-${process.pid}`;
const regularEmail = `teste-p02-${suffix}@ifscore.test`;

async function login(email, senha) {
  const response = await request(app).post('/api/auth/login').send({ email, senha });
  assert.equal(response.status, 200);
  return response.body.token;
}

async function cleanup() {
  if (regularUserId) await prisma.usuario.deleteMany({ where: { id_usuario: regularUserId } });
  await prisma.jogo.deleteMany({ where: { time_casa: { startsWith: `Teste ${suffix}` } } });
}

test.before(async () => {
  adminToken = await login('demo@ifscore.com', '123456');
  const user = await prisma.usuario.create({
    data: {
      nome_completo: 'Usuário de Teste',
      email: regularEmail,
      senha: await bcrypt.hash('123456', 4),
      perfil: 'P02'
    }
  });
  regularUserId = user.id_usuario;
  regularToken = await login(regularEmail, '123456');
});

test.after(async () => {
  await cleanup();
  await prisma.$disconnect();
});

test('rotas retornam 401 sem token e 403 para usuário não administrador', async () => {
  const unauthenticated = await request(app).get('/api/users');
  assert.equal(unauthenticated.status, 401);

  const regular = await request(app).get('/api/users').set('Authorization', `Bearer ${regularToken}`);
  assert.equal(regular.status, 403);
});

test('cria, consulta, atualiza e remove uma partida', async () => {
  const created = await request(app)
    .post('/api/matches')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ time_casa: `Teste ${suffix} Casa`, time_fora: 'Visitante', data_jogo: '2026-11-28', placar_casa: 1, placar_fora: 0 });
  assert.equal(created.status, 201);
  const id = created.body.id_jogo;

  const listed = await request(app).get('/api/matches').query({ status: 'Agendado' });
  assert.equal(listed.status, 200);
  assert.ok(listed.body.some(match => match.id_jogo === id));

  const updated = await request(app)
    .put(`/api/matches/${id}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ placar_casa: 2, status: 'Finalizado' });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.placar_casa, 2);

  const removed = await request(app)
    .delete(`/api/matches/${id}`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(removed.status, 204);
});

test('trata erros de validação, não encontrado e conflito de e-mail', async () => {
  const invalid = await request(app)
    .post('/api/matches')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ time_casa: '', time_fora: 'X', data_jogo: 'invalida' });
  assert.equal(invalid.status, 400);

  const missing = await request(app)
    .put('/api/matches/999999999')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ status: 'Finalizado' });
  assert.equal(missing.status, 404);

  const duplicate = await request(app)
    .post('/api/auth/signup')
    .send({ nome_completo: 'Outro Nome', email: regularEmail, senha: '123456' });
  assert.equal(duplicate.status, 409);
});

test('usuário comum não consegue criar partida administrativa', async () => {
  const response = await request(app)
    .post('/api/matches')
    .set('Authorization', `Bearer ${regularToken}`)
    .send({ time_casa: 'Não permitido', time_fora: 'Teste', data_jogo: '2026-11-28' });
  assert.equal(response.status, 403);
});
