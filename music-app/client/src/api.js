import axios from 'axios';

// В Electron (file://) используем абсолютный URL сервера
// В браузере — относительный (Vite proxy или тот же origin)
const baseURL = import.meta.env.VITE_API_BASE || '/api';

const api = axios.create({ baseURL });

api.interceptors.request.use(cfg => {
  const token = localStorage.getItem('token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

export default api;
