# Estratégia de testes do IFScore

Esta etapa não altera o comportamento funcional da aplicação. Ela protege a implementação existente com testes automatizados de unidade, API, frontend e ponta a ponta.

## Organização

```text
test/
├── unit/validation.test.js       # funções puras e schemas, node:test
├── api/routes.test.js             # rotas sem listen, Supertest
├── frontend/apiClient.test.js     # cliente HTTP, Vitest + JSDOM
└── e2e/admin-create-match.spec.js # fluxo no navegador, Playwright

public/apiClient.js                # módulo testável usado pelo frontend
vitest.config.js                   # JSDOM e cobertura do frontend
playwright.config.js               # servidor temporário e navegador
```

## Testes unitários

O arquivo `test/unit/validation.test.js` testa funções isoladas sem servidor, banco ou rede:

- normalização de nome e e-mail;
- e-mail inválido;
- senha curta;
- valores padrão de placar e status;
- valor ausente, string vazia e ID inválido;
- escaping de caracteres HTML, evitando injeção.

Execução rápida:

```bash
npm run test:unit
```

## Testes das rotas da API

`server.js` exporta `{ app, createApp }` e só chama `listen` quando é executado diretamente. Isso permite usar Supertest sem abrir porta:

```javascript
const { app } = require('../../server');
await request(app).get('/api/matches');
```

A suíte `test/api/routes.test.js` cobre:

- `401` sem token;
- `403` para usuário P02 em área administrativa;
- criação, consulta, atualização e remoção de partida;
- `400` para payload inválido;
- `404` para registro inexistente;
- `409` para e-mail duplicado;
- regra crítica de autorização: usuário comum não cria partida nem lista usuários;
- dados exclusivos por execução usando `Date.now()` e `process.pid`;
- e-mail desativado com `EMAIL_ENABLED=false`.

Execução:

```bash
npm run test:api
```

## Testes do frontend com mocks

O módulo `public/apiClient.js` concentra as chamadas HTTP e é usado pelo login. Ele pode ser carregado tanto no navegador quanto pelos testes.

`test/frontend/apiClient.test.js` usa Vitest e JSDOM. `fetch` e `localStorage` são substituídos por dublês para verificar:

- URL;
- método HTTP;
- JSON enviado;
- cabeçalho `Authorization`;
- upload multipart com `FormData`, sem sobrescrever `Content-Type`;
- respostas `201`, `204`, `400` e `403`;
- falha de rede;
- ausência de token e localStorage.

Execução:

```bash
npm run front:test
```

## Teste E2E

O arquivo `test/e2e/admin-create-match.spec.js` utiliza Playwright e percorre o fluxo real:

1. abre o site;
2. acessa Entrar;
3. preenche e-mail e senha usando `getByLabel`;
4. clica em Entrar usando `getByRole`;
5. preenche uma partida com dados únicos da execução;
6. salva pela interface;
7. verifica a mensagem e os times na tela;
8. remove o registro criado ao final pela API autenticada.

O servidor é iniciado automaticamente por `playwright.config.js` com `PORT=4173` e `EMAIL_ENABLED=false`.

Execução:

```bash
npx playwright install chromium
npm run e2e
```

O relatório HTML fica em:

```text
coverage/playwright-report/
```

## Cobertura e piso mínimo

Servidor:

```bash
npm test
```

O comando gera relatório textual e HTML em `coverage/`, mostrando percentual por arquivo e linhas não cobertas. Também falha se a cobertura ficar abaixo de:

```text
Linhas:       45%
Statements:   45%
Funções:      35%
Branches:     25%
```

Frontend:

```bash
npm run coverage:front
```

O Vitest gera relatório V8 textual e HTML. O piso configurado em `vitest.config.js` é:

```text
Linhas:       80%
Statements:   80%
Funções:      80%
Branches:     70%
```

A suíte atual do cliente frontend atingiu aproximadamente 97% de linhas, 90% de statements, 85% de funções e 72% de branches.

Cobertura completa:

```bash
npm run coverage
```

Todos os testes, incluindo E2E:

```bash
npm run test:all
```

## Testes rápidos e completos

Durante o desenvolvimento, executar a cada alteração:

```bash
npm run test:unit
npm run test:api
npm run front:test
```

Esses testes não dependem de navegador visível e terminam rapidamente. Antes de publicar ou abrir Pull Request, executar:

```bash
npm run coverage
npm run e2e
```

O E2E é mais lento porque inicia o servidor e abre um navegador real.

## Variáveis de ambiente de teste

Não são usadas credenciais SMTP nos testes. A configuração mínima é:

```env
NODE_ENV=test
EMAIL_ENABLED=false
JWT_SECRET=segredo-local-de-testes
```

O `.env` real não deve ser versionado. O banco de desenvolvimento existente é usado pela suíte de rotas, mas os registros criados pelos testes são identificados por um sufixo único e removidos ao final.

## Observação sobre TypeScript

O projeto original utiliza JavaScript CommonJS no backend e JavaScript no frontend. Para manter a mudança pequena e coerente com a base existente, os testes seguem a mesma linguagem, usando `node:test`, Supertest, Vitest e Playwright. Não foi introducida uma migração artificial para TypeScript, que aumentaria o risco sem melhorar a testabilidade desta etapa.
