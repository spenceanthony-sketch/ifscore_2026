(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IfscoreApi = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  function createApiClient({ baseUrl = '/api', fetchImpl, storage } = {}) {
    const fetcher = fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
    const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!fetcher) throw new Error('fetch não está disponível.');

    function token() {
      return store?.getItem('ifscore_token') || null;
    }

    function jsonHeaders() {
      const headers = { 'Content-Type': 'application/json' };
      if (token()) headers.Authorization = `Bearer ${token()}`;
      return headers;
    }

    async function request(path, options = {}) {
      const response = await fetcher(`${baseUrl}${path}`, {
        ...options,
        headers: { ...jsonHeaders(), ...(options.headers || {}) }
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(data.erro || `HTTP ${response.status}`);
        error.status = response.status;
        error.data = data;
        throw error;
      }
      return data;
    }

    return {
      login: (email, senha) => request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, senha })
      }),
      signup: (payload) => request('/auth/signup', {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
      getMatches: () => request('/matches'),
      createMatch: (payload) => request('/matches', {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
      deleteMatch: (id) => request(`/matches/${id}`, { method: 'DELETE' }),
      uploadMatchFile: async (id, file, method = 'PUT') => {
        const formData = new FormData();
        formData.append('arquivo_partida', file);
        const response = await fetcher(`${baseUrl}/matches/${id}/arquivo`, {
          method,
          headers: token() ? { Authorization: `Bearer ${token()}` } : {},
          body: formData
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          const error = new Error(data.erro || `HTTP ${response.status}`);
          error.status = response.status;
          error.data = data;
          throw error;
        }
        return data;
      }
    };
  }

  return { createApiClient };
});
