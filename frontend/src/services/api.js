import axios from 'axios';
import io from 'socket.io-client';

const BASE_URL = window.location.origin === 'http://localhost:5173' ? 'http://localhost:5000' : window.location.origin;
const API_BASE_URL = `${BASE_URL}/api`;

const socket = io(BASE_URL);

export { BASE_URL, API_BASE_URL, socket };

// Create a centralized Axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Attach JWT Token automatically
api.interceptors.request.use(
  (config) => {
    // 1. Get token from localStorage
    const token = localStorage.getItem('dhms_token');

    // 2. Attach token to headers if it exists
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response Interceptor: Global Error Handling & Retry Logic
api.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const { config, response } = error;

    // 1. Handle Rate Limiting (429) with Exponential Backoff
    if (response && response.status === 429) {
      config._retryCount = config._retryCount || 0;
      
      if (config._retryCount < 3) {
        config._retryCount += 1;
        const delay = Math.pow(2, config._retryCount) * 1000;
        console.warn(`Rate limit (429) hit. Retrying in ${delay}ms... (Attempt ${config._retryCount})`);
        
        await new Promise(resolve => setTimeout(resolve, delay));
        return api(config);
      }
    }

    // 2. Check for 401 Unauthorized (invalid/expired token)
    if (response && response.status === 401) {
      console.error('Session expired. Please log in again.');
      localStorage.removeItem('dhms_token');
      localStorage.removeItem('dhms_user');
      window.location.href = '/login';
    }

    // 3. Check for 403 Forbidden (wrong role)
    if (response && response.status === 403) {
      console.error('Access Denied: You do not have permission for this action.');
    }

    return Promise.reject(error);
  }
);

export default api;
