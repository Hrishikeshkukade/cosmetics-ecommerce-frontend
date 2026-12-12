import { createContext, useContext, useState } from 'react';
import { authService } from '../services/authService';
import { errorMessage } from '../services/api';

const AuthContext = createContext();

const loadUser = () => {
  try {
    return localStorage.getItem('token') ? JSON.parse(localStorage.getItem('user')) : null;
  } catch {
    return null;
  }
};

// eslint-disable-next-line react-refresh/only-export-components -- hook lives next to its provider
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(loadUser);
  // the session is read synchronously from storage, so there is nothing to wait for
  const loading = false;

  const login = async (credentials) => {
    try {
      const data = await authService.login(credentials);
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data));
      setUser(data);
      return { success: true };
    } catch (error) {
      // 401 = wrong credentials; 403 = account pending or rejected (message explains which)
      return { success: false, error: errorMessage(error, 'Login failed') };
    }
  };

const register = async (userData) => {
  try {
    const data = await authService.register(userData);

    if (data.approvalRequired) {
      return { success: true, approvalRequired: true, message: data.message };
    }

    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data));
    setUser(data);
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error, 'Registration failed') };
  }
};

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    window.location.href = '/';
  };

  const isAdmin = () => user?.role === 'ADMIN';

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    isAdmin,
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};