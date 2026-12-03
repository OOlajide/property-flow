import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: () => void;
}

const DEMO_ACCOUNTS = [
  { role: 'Administrator', email: 'admin@propertyflow.ng', name: 'Tunde Adeyemi' },
  { role: 'Property Manager', email: 'manager@propertyflow.ng', name: 'Chidinma Okafor' },
  { role: 'Landlord', email: 'landlord@propertyflow.ng', name: 'Alhaji Musa Danjuma' },
  { role: 'Tenant', email: 'tenant@propertyflow.ng', name: 'Ngozi Eze-Okoro' },
  { role: 'Contractor', email: 'contractor@propertyflow.ng', name: 'Ibrahim Bello' },
];

export function AuthModal({ open, onClose, onAuthenticated }: AuthModalProps) {
  const { loginWithEmail, registerAccount, loginWithGoogle, loading, error, clearError } = useAuth();
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+234 ');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (mode === 'signin') {
        await loginWithEmail(email, password);
      } else {
        await registerAccount({ email, password, fullName, phone });
      }
      onAuthenticated();
    } catch {
      // Error handled in AuthContext
    }
  };

  const handleGoogle = async () => {
    try {
      await loginWithGoogle();
      onAuthenticated();
    } catch {
      // Error handled in AuthContext
    }
  };

  const fillDemo = (demoEmail: string) => {
    clearError();
    setMode('signin');
    setEmail(demoEmail);
    setPassword('PropertyFlow#2026');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl overflow-hidden my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              {mode === 'signin' ? 'PropertyFlow Portal Sign In' : 'Create Client Account'}
            </h2>
            <p className="text-xs text-slate-500">
              Role-based access for Administrators, Property Managers, Landlords, Tenants, and Contractors
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-7 space-y-4">
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogle}
              className="w-full py-2.5 px-4 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Continue with Google
            </button>

            <div className="flex items-center gap-3 text-xs text-slate-400">
              <div className="flex-1 h-px bg-slate-200" />
              <span>or use portal credentials</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                    <input
                      required
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Phone (+234)</label>
                    <input
                      required
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="manager@propertyflow.ng"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              {error && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-[#0F4C3A] hover:bg-[#0B3B2D] disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {loading ? 'Verifying...' : mode === 'signin' ? 'Sign In to Workspace' : 'Create Account'}
              </button>
            </form>

            <div className="text-xs text-slate-600 pt-1">
              {mode === 'signin' ? (
                <button
                  type="button"
                  onClick={() => {
                    clearError();
                    setMode('register');
                  }}
                  className="text-[#0F4C3A] font-semibold hover:underline cursor-pointer"
                >
                  New resident? Register a tenant account
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    clearError();
                    setMode('signin');
                  }}
                  className="text-[#0F4C3A] font-semibold hover:underline cursor-pointer"
                >
                  Already have an account? Sign in
                </button>
              )}
            </div>
          </div>

          <div className="md:col-span-5 bg-[#F8F9FA] border border-slate-200 rounded-xl p-4 space-y-3">
            <div>
              <h3 className="font-display text-xs font-semibold text-slate-900">
                Demonstration Accounts
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any role to populate credentials (password:{' '}
                <code className="font-mono-tabular text-slate-800">PropertyFlow#2026</code>)
              </p>
            </div>
            <div className="space-y-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.role}
                  type="button"
                  onClick={() => fillDemo(acc.email)}
                  className="w-full text-left p-2.5 bg-white hover:border-[#0F4C3A] border border-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="text-xs font-semibold text-slate-900">{acc.role}</div>
                  <div className="text-[11px] text-slate-500 truncate font-mono-tabular">{acc.email}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
