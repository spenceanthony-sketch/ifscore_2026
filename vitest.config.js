const { defineConfig } = require('vitest/config');

module.exports = defineConfig({
  test: {
    environment: 'jsdom',
    include: ['test/frontend/**/*.test.js'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['public/apiClient.js'],
      thresholds: { lines: 80, functions: 80, statements: 80, branches: 70 }
    }
  }
});
