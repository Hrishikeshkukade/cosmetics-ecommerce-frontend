import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse } from '@/test/render';
import { ApiError, configureHttp, errorMessage, request } from './http';

describe('request', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    configureHttp({ getToken: () => null, onUnauthorized: () => {} });
  });

  it('turns the backend error contract into an ApiError', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(409, { status: 409, error: 'INSUFFICIENT_STOCK', message: 'Insufficient stock for product: X (available: 2)', requestId: 'r-1' }),
    );
    const err = await request('/orders', { method: 'POST', body: {} }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 409, code: 'INSUFFICIENT_STOCK', requestId: 'r-1' });
    expect(errorMessage(err)).toContain('available: 2');
  });

  it('sends the token and reports an expired session once', async () => {
    const onUnauthorized = vi.fn();
    configureHttp({ getToken: () => 'tok', onUnauthorized });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(401, { error: 'UNAUTHORIZED', message: 'Expired' }));
    await expect(request('/orders/my-orders')).rejects.toBeInstanceOf(ApiError);
    expect((fetchMock.mock.calls[0]![1]!.headers as Record<string, string>).Authorization).toBe('Bearer tok');
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('renews an expired access token once and repeats the request', async () => {
    const onUnauthorized = vi.fn();
    let token = 'old';
    const refresh = vi.fn(async () => { token = 'new'; return true; });
    configureHttp({ getToken: () => token, onUnauthorized, refresh });
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse(401, { message: 'Expired' }))
      .mockResolvedValueOnce(jsonResponse(200, { ok: true }));
    await expect(request('/orders/my-orders')).resolves.toEqual({ ok: true });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect((fetchMock.mock.calls[1]![1]!.headers as Record<string, string>).Authorization).toBe('Bearer new');
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('signs out when the renewal fails, and never loops', async () => {
    const onUnauthorized = vi.fn();
    const refresh = vi.fn(async () => false);
    configureHttp({ getToken: () => 'tok', onUnauthorized, refresh });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(401, { message: 'Expired' }));
    await expect(request('/orders/my-orders')).rejects.toBeInstanceOf(ApiError);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('sends cookies and the proof header to the auth endpoints', async () => {
    configureHttp({ getToken: () => null, onUnauthorized: () => {} });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(200, {}));
    await request('/auth/refresh', { method: 'POST' });
    const init = fetchMock.mock.calls[0]![1]!;
    expect(init.credentials).toBe('include');
    expect((init.headers as Record<string, string>)['X-Requested-With']).toBe('ssd-web');
  });

  it('does not treat a wrong password as an expired session', async () => {
    const onUnauthorized = vi.fn();
    configureHttp({ getToken: () => 'tok', onUnauthorized });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(401, { message: 'Invalid username or password' }));
    await expect(request('/auth/login', { method: 'POST', body: {}, skipAuthRedirect: true })).rejects.toThrow('Invalid username or password');
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('explains network failures in plain words', () => {
    expect(errorMessage(new TypeError('Failed to fetch'))).toMatch(/Cannot reach the server/);
  });
});
