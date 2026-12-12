import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderApp, signIn } from '@/test/render';
import { RequireAdmin, RequireAuth } from './Guards';

const routes = [
  { path: '/login', element: <p>Login page</p> },
  { path: '/', element: <p>Home page</p> },
  { path: '/account', element: <RequireAuth><p>Account page</p></RequireAuth> },
  { path: '/admin', element: <RequireAdmin><p>Admin page</p></RequireAdmin> },
];

describe('route guards', () => {
  it('sends guests to sign in', async () => {
    renderApp(routes, '/account');
    expect(await screen.findByText('Login page')).toBeInTheDocument();
  });

  it('lets signed-in customers into their account', async () => {
    signIn('CUSTOMER');
    renderApp(routes, '/account');
    expect(await screen.findByText('Account page')).toBeInTheDocument();
  });

  it('keeps customers out of the admin panel', async () => {
    signIn('CUSTOMER');
    renderApp(routes, '/admin');
    expect(await screen.findByText('Home page')).toBeInTheDocument();
  });

  it('lets admins in', async () => {
    signIn('ADMIN');
    renderApp(routes, '/admin');
    expect(await screen.findByText('Admin page')).toBeInTheDocument();
  });
});
