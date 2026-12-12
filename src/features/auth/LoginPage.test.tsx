import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeToken, jsonResponse, renderApp } from '@/test/render';
import { getSession } from '@/lib/session';
import LoginPage from './LoginPage';

const routes = [
  { path: '/login', element: <LoginPage /> },
  { path: '/', element: <p>Home page</p> },
  { path: '/admin', element: <p>Admin home</p> },
  { path: '/account/business', element: <p>Application status</p> },
];

const auth = (role: 'ADMIN' | 'CUSTOMER', accountStatus: string, approvalRequired: boolean) =>
  jsonResponse(200, { token: fakeToken(), type: 'Bearer', id: 1, username: 'u', email: 'u@x.in', role, accountStatus, approvalRequired });

async function signInAs(username: string, password: string) {
  await userEvent.type(screen.getByLabelText('Username'), username);
  await userEvent.type(screen.getByLabelText('Password'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('LoginPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the error for a wrong password and stays on the page', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(401, { error: 'UNAUTHORIZED', message: 'Invalid username or password' }));
    renderApp(routes, '/login');
    await signInAs('asha', 'wrong');
    expect(await screen.findByText('Invalid username or password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('sends a business waiting for verification to its application status', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(auth('CUSTOMER', 'PENDING', true));
    renderApp(routes, '/login');
    await signInAs('asha', 'secret123');
    expect(await screen.findByText('Application status')).toBeInTheDocument();
  });

  it('sends an approved business to the shop', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(auth('CUSTOMER', 'APPROVED', false));
    renderApp(routes, '/login');
    await signInAs('asha', 'secret123');
    expect(await screen.findByText('Home page')).toBeInTheDocument();
  });

  it('sends admins to the admin panel', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(auth('ADMIN', 'APPROVED', false));
    renderApp(routes, '/login');
    await signInAs('admin', 'secret123');
    expect(await screen.findByText('Admin home')).toBeInTheDocument();
    expect(getSession()?.user.role).toBe('ADMIN');
  });
});
