const test = require('node:test');
const assert = require('node:assert/strict');
const {
  signupSchema,
  matchCreateSchema,
  matchesQuerySchema,
  idParamsSchema
} = require('../../src/validation/schemas');
const { escapeHtml } = require('../../src/services/emailService');

test('signupSchema normaliza e-mail e espaços do nome', () => {
  const result = signupSchema.parse({ nome_completo: '  Ana Silva  ', email: ' ANA@EXEMPLO.COM ', senha: '123456' });
  assert.deepEqual(result, { nome_completo: 'Ana Silva', email: 'ana@exemplo.com', senha: '123456' });
});

test('signupSchema rejeita e-mail inválido e senha curta', () => {
  const result = signupSchema.safeParse({ nome_completo: 'A', email: 'nao-email', senha: '123' });
  assert.equal(result.success, false);
  assert.ok(result.error.issues.some(issue => issue.path[0] === 'email'));
  assert.ok(result.error.issues.some(issue => issue.path[0] === 'senha'));
});

test('matchCreateSchema aplica placares padrão e status padrão', () => {
  const result = matchCreateSchema.parse({ time_casa: 'IFPB', time_fora: 'IFScore', data_jogo: '2026-11-28' });
  assert.equal(result.placar_casa, 0);
  assert.equal(result.placar_fora, 0);
  assert.equal(result.status, 'Agendado');
});

test('schemas rejeitam valores ausentes, vazios e IDs inválidos', () => {
  assert.equal(matchesQuerySchema.parse({}).page, 1);
  assert.equal(matchesQuerySchema.safeParse({ page: 0 }).success, false);
  assert.equal(idParamsSchema.safeParse({ id: 'abc' }).success, false);
  assert.equal(matchCreateSchema.safeParse({ time_casa: '', time_fora: 'A', data_jogo: 'data inválida' }).success, false);
});

test('escapeHtml protege caracteres especiais e string ausente', () => {
  assert.equal(escapeHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
  assert.equal(escapeHtml(null), 'null');
  assert.equal(escapeHtml('á & ç'), 'á &amp; ç');
});
