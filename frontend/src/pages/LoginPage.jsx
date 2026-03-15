import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const LoginPage = () => {
  const { login } = useAuth();
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [secretCode, setSecretCode] = useState(''); // Hidden admin code

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'PATIENT' // Default role for registration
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
              
              <div className="form-group">
                <label>Account Type</label>
                <select 
                  name="role" 
                  className="form-control" 
                  value={formData.role} 
                  onChange={handleChange}
                >
                  <option value="PATIENT">Patient</option>
                  <option value="DOCTOR">Doctor</option>
                  <option value="LAB_STAFF">Lab Staff</option>
                  {secretCode === 'DHMS-ADMIN-XYZ' && <option value="ADMIN">System Admin</option>}
                </select>
              </div>

              {/* Secret Admin Input */}
              <div className="form-group" style={{marginTop: '-0.5rem'}}>
                 <label style={{ fontSize: '0.75rem', color: '#666', marginBottom: '2px', display: 'block' }}>* This is for Admin</label>
                 <input 
                  type="text" 
                  style={{border: '1px dashed #ccc', background: 'transparent', outline: 'none', color: '#666', height: '30px', width: '100%', fontSize: '0.8rem', padding: '0 5px', borderRadius: '4px'}} 
                  value={secretCode} 
                  onChange={(e) => setSecretCode(e.target.value)} 
                  placeholder="Secret Code (Optional)"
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
