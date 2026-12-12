import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const LoginPage = () => {
  const { login } = useAuth();
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: ''
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isLoginMode) {
        // Request Login
        const res = await api.post('/auth/login', {
          email: formData.email,
          password: formData.password
        });
        
        // Pass JWT token directly to our AuthContext which saves and redirects
        if (res.data.token) {
          login(res.data.token);
        }
      } else {
        // Request Registration
        await api.post('/auth/register', formData);
        
        // Auto-switch to login mode so they can actually log in
        setIsLoginMode(true);
        setError('Registration successful! Please log in.');
        
        // Clear sensitive info temporarily except email
        setFormData({ ...formData, password: '', name: '' });
      }
    } catch (err) {
      if (err.response && err.response.data && err.response.data.message) {
        setError(err.response.data.message);
      } else {
        setError('Something went wrong. Please try again later.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <h1>DHMS Portal</h1>
          <p>{isLoginMode ? 'Welcome back! Please login' : 'Create an account to get started'}</p>
        </div>

        {error && <div className="error-message" style={error.includes('successful') ? {backgroundColor: '#d1fae5', color: '#059669'} : {}}>{error}</div>}

        <form onSubmit={handleSubmit}>
          {!isLoginMode && (
            <>
              <div className="form-group">
                <label>Full Name</label>
                <input 
                  type="text" 
                  name="name" 
                  className="form-control" 
                  value={formData.name} 
                  onChange={handleChange} 
                  required 
                  placeholder="John Doe"
                />
              </div>
            </>
          )}

          <div className="form-group">
            <label>Email Address</label>
            <input 
              type="email" 
              name="email" 
              className="form-control" 
              value={formData.email} 
              onChange={handleChange} 
              required 
              placeholder="you@email.com"
            />
          </div>

          <div className="form-group">
            <label>Password</label>
            <input 
              type="password" 
              name="password" 
              className="form-control" 
              value={formData.password} 
              onChange={handleChange} 
              required 
              placeholder="••••••••"
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Processing...' : (isLoginMode ? 'Sign In' : 'Create Account')}
          </button>
        </form>

        <div className="auth-switch">
          {isLoginMode ? "Don't have an account? " : "Already have an account? "}
          <button type="button" onClick={() => { setIsLoginMode(!isLoginMode); setError(null); }}>
            {isLoginMode ? 'Sign up' : 'Log in'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
