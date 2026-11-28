import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createApiClient } from '../../public/apiClient.js';

function response(body, ok = true, status = 200) {
  return { ok, status, json: vi.fn().mockResolvedValue(body) };
}

describe('cliente de API do frontend', () => {
  let fetchMock;
  let storage;

  beforeEach(() => {
    fetchMock = vi.fn();
    storage = {
      getItem: vi.fn(() => 'token-de-teste'),
      setItem: vi.fn(),
      removeItem: vi.fn()
    };
  });

  it('faz login com URL, método, JSON e headers esperados', async () => {
    fetchMock.mockResolvedValue(response({ token: 'novo-token', usuario: { id_usuario: 1 } }));
    const api = createApiClient({ baseUrl: '/api', fetchImpl: fetchMock, storage });

    const result = await api.login('admin@ifscore.com', '123456');

    expect(result.token).toBe('novo-token');
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-de-teste' },
      body: JSON.stringify({ email: 'admin@ifscore.com', senha: '123456' })
    }));
  });

  it('transforma resposta de erro em exceção com status e mensagem', async () => {
    fetchMock.mockResolvedValue(response({ erro: 'Acesso negado.' }, false, 403));
    const api = createApiClient({ fetchImpl: fetchMock, storage });

    await expect(api.getMatches()).rejects.toMatchObject({ status: 403, message: 'Acesso negado.' });
  });

  it('cadastra, consulta e remove partidas com o token salvo', async () => {
    fetchMock
      .mockResolvedValueOnce(response({ mensagem: 'cadastrado' }, true, 201))
      .mockResolvedValueOnce(response({ id_jogo: 9 }, true, 201))
      .mockResolvedValueOnce(response([{ id_jogo: 9 }]))
      .mockResolvedValueOnce(response({}, true, 204));
    const api = createApiClient({ fetchImpl: fetchMock, storage });

    await api.signup({ nome_completo: 'Teste', email: 'teste@ifscore.test', senha: '123456' });
    await api.createMatch({ time_casa: 'Casa', time_fora: 'Fora' });
    await api.getMatches();
    await api.deleteMatch(9);

    expect(fetchMock).toHaveBeenCalledWith('/api/auth/signup', expect.objectContaining({ method: 'POST' }));
    expect(fetchMock).toHaveBeenCalledWith('/api/matches/9', expect.objectContaining({ method: 'DELETE' }));
  });

  it('envia upload multipart com Authorization sem sobrescrever o Content-Type', async () => {
    fetchMock.mockResolvedValue(response({ mensagem: 'ok' }, true, 201));
    const api = createApiClient({ baseUrl: '/api', fetchImpl: fetchMock, storage });
    const file = new File(['imagem'], 'partida.png', { type: 'image/png' });

    await api.uploadMatchFile(7, file);

    const [, options] = fetchMock.mock.calls[0];
    expect(fetchMock.mock.calls[0][0]).toBe('/api/matches/7/arquivo');
    expect(options.method).toBe('PUT');
    expect(options.headers).toEqual({ Authorization: 'Bearer token-de-teste' });
    expect(options.body).toBeInstanceOf(FormData);
    expect(options.body.get('arquivo_partida').name).toBe('partida.png');
  });

  it('funciona sem localStorage e reporta falha de rede no upload', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    const api = createApiClient({ fetchImpl: fetchMock, storage: null });
    const file = new File(['imagem'], 'partida.png', { type: 'image/png' });

    await expect(api.uploadMatchFile(2, file)).rejects.toThrow('offline');
    const [, options] = fetchMock.mock.calls[0];
    expect(options.headers).toEqual({});
  });

  it('trata erro HTTP no upload com status e mensagem da API', async () => {
    fetchMock.mockResolvedValue(response({ erro: 'Arquivo muito grande.' }, false, 400));
    const api = createApiClient({ fetchImpl: fetchMock, storage });
    const file = new File(['imagem'], 'partida.png', { type: 'image/png' });

    await expect(api.uploadMatchFile(3, file)).rejects.toMatchObject({
      status: 400,
      message: 'Arquivo muito grande.'
    });
  });
});
