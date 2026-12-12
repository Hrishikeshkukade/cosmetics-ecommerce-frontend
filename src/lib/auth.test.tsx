import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { fakeToken, jsonResponse, renderApp } from '@/test/render';
import { RequireAuth } from '@/components/layout/Guards';
import { getSession, setSessionHint } from './session';

const routes = [
  { path: '/login', element: <p>Login page</p> },
  { path: '/account', element: <RequireAuth><p>Account page</p></RequireAuth> },
];
const auth = () => jsonResponse(200, { token: fakeToken(), type: 'Bearer', id: 1, username: 'asha', email: 'a@x.in', role: 'CUSTOMER', accountStatus: 'APPROVED', approvalRequired: false });

describe('restoring a sign-in', () => {
  afterEach(() => vi.restoreAllMocks());

  it('brings a returning visitor back through the refresh cookie, without a login page flash', async () => {
    setSessionHint(true);
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(auth());
    renderApp(routes, '/account');
    expect(await screen.findByText('Account page')).toBeInTheDocument();
    expect(String(fetchMock.mock.calls[0]![0])).toContain('/auth/refresh');
    expect(getSession()?.user.username).toBe('asha');
  });

  it('sends them to sign in when the cookie is no longer valid', async () => {
    setSessionHint(true);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(401, { message: 'Your session has ended.' }));
    renderApp(routes, '/account');
    expect(await screen.findByText('Login page')).toBeInTheDocument();
    expect(localStorage.getItem('ssd.signedIn')).toBeNull();
  });

  it('does not call the server at all for a visitor who never signed in', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(200, []));
    renderApp(routes, '/account');
    expect(await screen.findByText('Login page')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/auth/refresh'))).toBe(false);
  });
});
