import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeToken, jsonResponse, renderApp } from '@/test/render';
import LoginPage from './LoginPage';

const routes = [
  { path: '/login', element: <LoginPage /> },
  { path: '/', element: <p>Home page</p> },
  { path: '/admin', element: <p>Admin home</p> },
];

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

  it('explains when an account is still waiting for approval', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(403, { error: 'ACCOUNT_NOT_APPROVED', message: 'Your account is pending approval.' }));
    renderApp(routes, '/login');
    await signInAs('asha', 'secret123');
    expect(await screen.findByText('Your account is pending approval.')).toBeInTheDocument();
  });

  it('sends admins to the admin panel', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(200, { token: fakeToken(), id: 1, username: 'admin', email: 'a@x.in', role: 'ADMIN' }));
    renderApp(routes, '/login');
    await signInAs('admin', 'secret123');
    expect(await screen.findByText('Admin home')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('ssd.session')!).user.role).toBe('ADMIN');
  });
});
