import React, { createContext, useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    // 3. check token on page load
    const token = localStorage.getItem('dhms_token');
    if (token) {
      try {
        const decodedUser = jwtDecode(token);
        
        // Check if token is expired
        if (decodedUser.exp * 1000 < Date.now()) {
          logout();
        } else {
          setUser(decodedUser);
        }
      } catch (error) {
        console.error('Invalid token format');
        logout();
      }
    }
    setLoading(false);
  }, []);

  // 1. login → save token
  const login = (token) => {
    localStorage.setItem('dhms_token', token);
    const decodedUser = jwtDecode(token);
    setUser(decodedUser);
    
    // Redirect based on role
    if (decodedUser.role === 'ADMIN') navigate('/admin/dashboard');
    else if (decodedUser.role === 'DOCTOR') navigate('/doctor/dashboard');
    else if (decodedUser.role === 'LAB_STAFF') navigate('/lab/dashboard');
    else navigate('/patient/dashboard');
  };

  // 4. logout → remove token
  const logout = () => {
    localStorage.removeItem('dhms_token');
    setUser(null);
    navigate('/login');
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isAuthenticated: !!user, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
