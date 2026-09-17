import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';

export const Login = ({ onLoginSuccess }: { onLoginSuccess: (user: any) => void }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) return;
    
    setLoading(true);
    setError('');
    try {
      const res = await window.electronAPI.login(username, password);
      if (res.success && res.user) {
        onLoginSuccess(res.user);
      } else {
        setError(res.reason || 'Login gagal.');
      }
    } catch (err: any) {
      setError('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen w-full items-center justify-center bg-background text-foreground">
      <div className="w-full max-w-md p-8 border rounded-lg bg-card shadow-lg">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center mb-4">
            <ShieldCheck className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">BugHunter Pro</h1>
          <p className="text-sm text-muted-foreground mt-1">Local Security Assessment Platform</p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded bg-red-500/10 border border-red-500/20 text-red-500 text-sm text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Username</label>
            <input 
              type="text" 
              value={username} 
              onChange={e => setUsername(e.target.value)} 
              className="w-full p-2.5 rounded bg-background border border-border focus:border-primary outline-none" 
              required 
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Password</label>
            <input 
              type="password" 
              value={password} 
              onChange={e => setPassword(e.target.value)} 
              className="w-full p-2.5 rounded bg-background border border-border focus:border-primary outline-none" 
              required 
            />
          </div>
          <button 
            type="submit" 
            disabled={loading}
            className="w-full py-2.5 bg-primary text-primary-foreground rounded font-medium disabled:opacity-50 mt-4 transition-colors hover:bg-primary/90"
          >
            {loading ? 'Authenticating...' : 'Login'}
          </button>
        </form>
        
        <div className="mt-6 text-center text-xs text-muted-foreground">
          Sistem lokal otomatis menginisialisasi kredensial (admin/admin) jika database kosong.
        </div>
      </div>
    </div>
  );
};
