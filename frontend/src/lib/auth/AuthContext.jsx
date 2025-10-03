import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { notify } from '../ui/toast';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // DEV MODE: Provide mock user
    const DEV_MODE = true;
    
    if (DEV_MODE) {
      const mockUser = {
        id: 'mock-user-id',
        email: 'dev@example.com',
        first_name: 'Development',
        last_name: 'User',
        role: 'admin',
        tenant_id: 'tenant-acme'
      };
      setUser(mockUser);
      setLoading(false);
      return;
    }
    
    // Original auth logic (disabled in dev mode)
    const token = localStorage.getItem('accessToken');
    if (!token) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const resp = await api.get('/auth/profile');
        setUser(resp.data.data.user);
      } catch (err) {
        // token invalid, cleanup
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const logout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    setUser(null);
    notify.success('Signed out');
    navigate('/login');
  };

  const hasRole = (roles) => {
    if (!user?.role) return false;
    if (Array.isArray(roles)) return roles.includes(user.role);
    return user.role === roles;
  };

  const value = useMemo(() => ({ user, setUser, hasRole, logout, loading }), [user, loading, hasRole, logout]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

