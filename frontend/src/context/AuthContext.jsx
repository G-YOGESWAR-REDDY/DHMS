import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import { socket } from '../services/api';

const AuthContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);

const getInitialUser = () => {
  const token = localStorage.getItem('dhms_token');
  if (!token) return null;
  try {
    const decodedUser = jwtDecode(token);
    if (decodedUser.exp * 1000 < Date.now()) {
      localStorage.removeItem('dhms_token');
      return null;
    }
    return decodedUser;
  } catch {
    localStorage.removeItem('dhms_token');
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(getInitialUser);
  const navigate = useNavigate();

  // logout -> remove token
  const logout = useCallback(() => {
    localStorage.removeItem('dhms_token');
    if (socket.connected) socket.disconnect();
    setUser(null);
    navigate('/login');
  }, [navigate]);

  useEffect(() => {
    if (user && !socket.connected) {
      socket.connect();
    }
  }, [user]);

  // login -> save token
  const login = (token) => {
    localStorage.setItem('dhms_token', token);
    const decodedUser = jwtDecode(token);
    setUser(decodedUser);
    if (!socket.connected) socket.connect();
    
    // Redirect based on role
    if (decodedUser.role === 'ADMIN') navigate('/admin/dashboard');
    else if (decodedUser.role === 'DOCTOR') navigate('/doctor/dashboard');
    else if (decodedUser.role === 'LAB_STAFF') navigate('/lab/dashboard');
    else navigate('/patient/dashboard');
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isAuthenticated: !!user, loading: false }}>
      {children}
    </AuthContext.Provider>
  );
};
