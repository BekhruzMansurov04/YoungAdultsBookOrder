import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { api, getToken, setToken } from '../api.js';
import { API_BASE } from '../config.js';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken());
  const [socket, setSocket] = useState(null);
  const [tokenState, setTokenState] = useState(getToken());

  // token o'zgarganda socketni qayta ulaymiz
  useEffect(() => {
    const s = io(API_BASE || undefined, { auth: { token: tokenState || '' }, transports: ['websocket', 'polling'] });
    setSocket(s);
    return () => s.disconnect();
  }, [tokenState]);

  useEffect(() => {
    if (!getToken()) return;
    api.get('/api/me').then(setUser).catch((e) => { if (e.status === 401 || e.status === 403 || e.status === 404) { setToken(null); setTokenState(null); } }).finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email, password) => {
    const r = await api.post('/api/auth/login', { email, password });
    setToken(r.token); setTokenState(r.token); setUser(r.user);
    return r.user;
  }, []);

  const register = useCallback(async (data) => {
    const r = await api.post('/api/auth/register', data);
    setToken(r.token); setTokenState(r.token); setUser(r.user);
    return r.user;
  }, []);

  const logout = useCallback(() => { setToken(null); setTokenState(null); setUser(null); }, []);

  return (
    <AuthCtx.Provider value={{ user, setUser, loading, login, register, logout, socket }}>
      {children}
    </AuthCtx.Provider>
  );
}

// real vaqt hodisalarini tinglash
export function useLive(events, handler) {
  const { socket } = useAuth();
  useEffect(() => {
    if (!socket) return undefined;
    const list = Array.isArray(events) ? events : [events];
    list.forEach((e) => socket.on(e, handler));
    return () => list.forEach((e) => socket.off(e, handler));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, handler]);
}
