import { Button, IconButton } from '../components/ui/primitives.jsx';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store/useStore.js';
import client from '../api/client.js';
import { Cpu, Lock, Eye, EyeOff, AlertCircle } from 'lucide-react';

export default function Login() {
  const [totp, setTotp] = useState(false);
  const [code, setCode] = useState('');
  useEffect(() => {
    let active = true;
    client.get('/auth/config').then(({ data }) => { if (active) setTotp(data?.totp === true); }).catch(() => { if (active) setTotp(false); });
    return () => { active = false; };
  }, []);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const setUser = useStore(s => s.setUser);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await client.post('/auth/login', { username, password, ...(totp ? { code } : {}) });
      const me = await client.get('/auth/me');
      setUser(me.data);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Incorrect username or password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="h-dvh overflow-y-auto py-8 bg-panel-bg flex items-center justify-center relative">

      {/* Rack-ruler backdrop — the tick marks of a server rail, not a decorative grid */}
      <div className="absolute inset-0 bg-rack-ruler opacity-50 pointer-events-none" />

      {/* Card */}
      <div className="relative w-full max-w-sm mx-4 ">

        {/* Nameplate */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-md border border-panel-border-light bg-panel-surface flex items-center justify-center shrink-0">
            <Cpu size={18} className="text-panel-accent" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-panel-text truncate">ServerPanel</h1>
            <p className="text-panel-muted text-xs truncate">Ubuntu server management</p>
          </div>
          <span className="led led-ok ml-auto shrink-0" title="Server is up" />
        </div>

        {/* Form panel */}
        <div className="bg-panel-surface border border-panel-border rounded-md p-6">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">

            {/* Username */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="username" className="text-[13px] text-panel-muted font-medium">Username</label>
              <input
                id="username" type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                className="w-full bg-panel-bg border border-panel-border rounded px-3 py-2.5 text-sm font-mono text-panel-text placeholder-panel-muted
                  focus:outline-none focus:border-panel-accent focus:ring-1 focus:ring-panel-accent/20 transition-colors"
                placeholder="admin"
                autoFocus
                autoComplete="username"
              />
            </div>

            {/* Password */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="password" className="text-[13px] text-panel-muted font-medium">Password</label>
              <div className="relative">
                <input
                  id="password" type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full bg-panel-bg border border-panel-border rounded px-3 py-2.5 pr-9 text-sm font-mono text-panel-text placeholder-panel-muted
                    focus:outline-none focus:border-panel-accent focus:ring-1 focus:ring-panel-accent/20 transition-colors"
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
                <IconButton
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  type="button"
                  onClick={() => setShowPw(v => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-panel-muted hover:text-panel-text transition-colors"
                >
                  {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                </IconButton>
              </div>
            </div>

            {totp && <div className="flex flex-col gap-1.5">
              <label htmlFor="auth-code" className="text-sm text-panel-muted font-medium">Authentication code</label>
              <input id="auth-code" type="text" value={code} onChange={e => setCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required className="w-full bg-panel-bg border border-panel-border rounded px-3 py-2.5 text-sm font-mono text-panel-text" />
            </div>}
            {/* Error */}
            {error && (
              <div role="alert" className="flex items-center gap-2 bg-panel-red/10 border border-panel-red/25 rounded px-3 py-2.5">
                <AlertCircle size={14} className="text-panel-red shrink-0" />
                <span className="text-panel-red text-xs">{error}</span>
              </div>
            )}

            {/* Submit */}
            <Button variant="primary" aria-busy={loading}
              type="submit"
              disabled={loading || !username || !password || (totp && code.length !== 6)}
              className="w-full flex items-center justify-center gap-2 bg-panel-accent text-panel-bg rounded px-4 py-2.5 text-[15px] font-semibold
                hover:bg-panel-accent/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 mt-1"
            >
              <Lock size={14} />
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-3.5 h-3.5 border-2 border-panel-bg/30 border-t-panel-bg rounded-full animate-spin" />
                  Signing in…
                </span>
              ) : 'Sign in'}
            </Button>
          </form>
        </div>

        {/* Footer */}
        <p className="text-center text-panel-muted text-xs mt-5">
          Sessions last 24 hours.
        </p>
      </div>
    </div>
  );
}
