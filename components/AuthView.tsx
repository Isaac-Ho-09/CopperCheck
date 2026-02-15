import React, { useState } from 'react';
import { authService } from '../services/authService';
import { saveSupabaseConfig, isSupabaseConfigured, clearSupabaseConfig } from '../services/supabase';
import { User } from '../types';
import { Loader2, ArrowRight, Database, Settings2, Lock } from 'lucide-react';
import Logo from './Logo';

interface AuthViewProps {
  onAuthSuccess: (user: User) => void;
}

const AuthView: React.FC<AuthViewProps> = ({ onAuthSuccess }) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [viewState, setViewState] = useState<'auth' | 'config'>('auth');
  
  // Auth Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Config Form State
  // Pre-fill defaults if not set in local storage
  const [dbUrl, setDbUrl] = useState(localStorage.getItem('custom_supabase_url') || 'https://pwbdzbkjqmxngkcetyhp.supabase.co');
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      // Simulate network delay for better UX
      await new Promise(resolve => setTimeout(resolve, 800));

      let user: User;
      if (mode === 'signup') {
        if (!name.trim()) throw new Error("Name is required");
        user = await authService.signup(email, password, name);
      } else {
        user = await authService.login(email, password);
      }
      onAuthSuccess(user);
    } catch (err: any) {
      setError(err.message || "An error occurred");
      
      // Auto-switch suggestion
      if (err.message.includes('Sign In') || err.message.includes('Log In')) {
         setTimeout(() => {
           setMode('login');
           setError('Switching to login...');
           setTimeout(() => setError(null), 1500);
         }, 1500);
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (viewState === 'config') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-stone-50">
        <div className="w-full max-w-sm animate-in fade-in zoom-in-95 duration-500">
          <div className="bg-white p-8 rounded-3xl shadow-xl border border-stone-100">
            <h2 className="text-xl font-bold text-stone-800 mb-2 flex items-center gap-2">
              <Database className="text-copper-600" />
              Cloud Configuration
            </h2>
            
            <div className="bg-stone-50 p-4 rounded-xl mb-6 border border-stone-100 flex gap-3">
               <Lock className="text-stone-400 shrink-0" size={20} />
               <p className="text-xs text-stone-500 leading-relaxed">
                 This application is connected to a managed Supabase instance. 
                 Configuration is locked for security reasons.
               </p>
            </div>

            <form className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-400 uppercase tracking-wide mb-1.5 ml-1">Project URL</label>
                <input
                  type="url"
                  disabled
                  value={dbUrl}
                  className="w-full bg-stone-100 border border-stone-200 rounded-xl px-4 py-3 text-stone-500 text-sm font-mono focus:outline-none cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-400 uppercase tracking-wide mb-1.5 ml-1">API Key</label>
                <input
                  type="password"
                  disabled
                  value="********************************************************" 
                  className="w-full bg-stone-100 border border-stone-200 rounded-xl px-4 py-3 text-stone-500 text-sm font-mono focus:outline-none cursor-not-allowed"
                />
              </div>
            </form>

            <button
              onClick={() => setViewState('auth')}
              className="w-full mt-6 bg-stone-800 text-white font-bold py-4 rounded-xl shadow-lg hover:bg-stone-700 transition-colors"
            >
              Back to Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-stone-50">
      <div className="w-full max-w-sm animate-in fade-in zoom-in-95 duration-500">
        
        <div className="text-center mb-8">
          <div className="flex justify-center mb-3">
             <div className="w-20 h-20 bg-copper-100/50 rounded-full flex items-center justify-center">
               <Logo size={80} />
             </div>
          </div>
          <h1 className="text-3xl font-extrabold text-stone-800 tracking-tight">Copper<span className="text-copper-600">Check</span></h1>
          <p className="text-stone-500 text-sm mt-2">Manage your daily intake with ease.</p>
        </div>

        <div className="bg-white p-8 rounded-3xl shadow-xl shadow-stone-200/50 border border-stone-100">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-stone-800">
              {mode === 'login' ? 'Welcome Back' : 'Create Account'}
            </h2>
            {isSupabaseConfigured ? (
               <span className="flex items-center gap-1 text-[10px] bg-emerald-100 text-emerald-700 px-2 py-1 rounded-full font-bold">
                 <Database size={10} /> Cloud Active
               </span>
            ) : (
               <span className="flex items-center gap-1 text-[10px] bg-stone-100 text-stone-500 px-2 py-1 rounded-full font-bold">
                 Local Mode
               </span>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-stone-400 uppercase tracking-wide mb-1.5 ml-1">Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-stone-800 focus:outline-none focus:ring-2 focus:ring-copper-400/50 transition-all"
                  placeholder="Jane Doe"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-400 uppercase tracking-wide mb-1.5 ml-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-stone-800 focus:outline-none focus:ring-2 focus:ring-copper-400/50 transition-all"
                placeholder="jane@example.com"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-400 uppercase tracking-wide mb-1.5 ml-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-stone-800 focus:outline-none focus:ring-2 focus:ring-copper-400/50 transition-all"
                placeholder="••••••••"
              />
            </div>

            {error && (
              <div className="p-3 bg-rose-50 text-rose-600 text-sm rounded-xl font-medium flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
                <span className="w-1.5 h-1.5 bg-rose-500 rounded-full shrink-0"></span>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-stone-800 text-white font-bold py-4 rounded-xl shadow-lg shadow-stone-300 hover:bg-stone-700 active:scale-[0.98] transition-all flex items-center justify-center gap-2 mt-2"
            >
              {isLoading ? <Loader2 className="animate-spin" size={20} /> : (
                <>
                  {mode === 'login' ? 'Sign In' : 'Create Account'}
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 text-center space-y-4">
            <p className="text-sm text-stone-500">
              {mode === 'login' ? "Don't have an account?" : "Already have an account?"}
              <button
                onClick={() => {
                  setMode(mode === 'login' ? 'signup' : 'login');
                  setError(null);
                }}
                className="ml-1.5 text-copper-600 font-bold hover:text-copper-700 transition-colors"
              >
                {mode === 'login' ? 'Sign up' : 'Log in'}
              </button>
            </p>

            <div className="border-t border-stone-100 pt-4">
              <button 
                onClick={() => setViewState('config')}
                className="text-xs text-stone-400 font-medium hover:text-stone-600 flex items-center justify-center gap-1.5 w-full"
              >
                <Lock size={12} />
                Cloud Database Configured (Locked)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthView;