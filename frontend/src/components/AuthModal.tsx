import { useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { useUiStore } from '../stores/uiStore';
import { useAuthStore } from '../stores/authStore';
import { api, ApiError } from '../services/api';
import { Modal } from './ui/Modal';
import { Field, Input } from './ui/Form';
import { Button } from './ui/Button';
import { cn } from '../lib/utils';
import { applyTheme } from '../stores/uiStore';

type Mode = 'login' | 'register' | 'forgot';

export function AuthModal() {
  const open = useUiStore((state) => state.authOpen);
  const mode = useUiStore((state) => state.authMode);
  const setAuthOpen = useUiStore((state) => state.setAuthOpen);
  const login = useAuthStore((state) => state.login);
  const register = useAuthStore((state) => state.register);
  const toast = useUiStore((state) => state.toast);
  const hydrate = useUiStore((state) => state.hydrateServerPreferences);
  const preferences = useUiStore((state) => state.preferences);
  const [localMode, setLocalMode] = useState<Mode>(mode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetLink, setResetLink] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setLocalMode(mode);
      setError(null);
      setResetLink(null);
    }
  }, [open, mode]);

  const finish = (name: string) => {
    const prefs = useAuthStore.getState().user?.preferences;
    if (prefs) hydrate(prefs);
    applyTheme(useUiStore.getState().preferences);
    toast({ title: `Welcome, ${name.split(' ')[0]}`, message: 'Paper account and watchlists are synced.', tone: 'success' });
    setAuthOpen(false);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (localMode === 'forgot') {
      setBusy(true);
      try {
        const response = await api.auth.forgot(email.trim());
        if (response.devResetToken) {
          setResetLink(response.devResetToken);
        } else {
          setResetLink('sent');
        }
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Unable to request a reset.');
      } finally {
        setBusy(false);
      }
      return;
    }
    if (localMode === 'register' && name.trim().length < 2) {
      setError('Please enter your name.');
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      if (localMode === 'login') {
        const user = await login(email.trim(), password);
        finish(user.name);
      } else {
        const user = await register(name.trim(), email.trim(), password);
        finish(user.name);
      }
      setPassword('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => setAuthOpen(false)}
      title={localMode === 'login' ? 'Sign in to NOVA' : localMode === 'register' ? 'Create your NOVA account' : 'Reset your password'}
      description={
        localMode === 'login'
          ? 'Sync watchlists, drawings, alerts and your $100,000 paper account.'
          : localMode === 'register'
            ? 'Free, no keys required. You start with a simulated $100,000 balance.'
            : 'Enter the email on your account and we will generate a reset token.'
      }
      size="sm"
    >
      <form onSubmit={submit} className="space-y-3.5">
        {localMode === 'register' && (
          <Field label="Name" htmlFor="auth-name">
            <div className="relative">
              <UserRound size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#5b667a]" />
              <Input
                id="auth-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Alex Morgan"
                className="pl-9"
                autoComplete="name"
              />
            </div>
          </Field>
        )}
        <Field label="Email" htmlFor="auth-email">
          <div className="relative">
            <Mail size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#5b667a]" />
            <Input
              id="auth-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="pl-9"
              autoComplete="email"
            />
          </div>
        </Field>
        {localMode !== 'forgot' && (
          <Field
            label="Password"
            htmlFor="auth-password"
            hint={localMode === 'login' ? 'At least 8 characters' : 'Use 8+ characters'}
          >
            <div className="relative">
              <Lock size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#5b667a]" />
              <Input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
                className="pl-9 pr-9"
                autoComplete={localMode === 'login' ? 'current-password' : 'new-password'}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5b667a] hover:text-nova-text"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </Field>
        )}

        {error && (
          <p className="rounded-lg border border-nova-red/25 bg-nova-red/10 px-3 py-2 text-[11.5px] text-nova-red">
            {error}
          </p>
        )}

        {resetLink && (
          <div className="rounded-lg border border-nova-green/25 bg-nova-green/10 px-3 py-2.5 text-[11.5px] text-nova-green">
            {resetLink === 'sent' ? (
              'If that email exists, a reset token has been generated. Check the backend console.'
            ) : (
              <>
                Dev reset token: <span className="mono break-all">{resetLink}</span>
                <p className="mt-1 text-[10.5px] text-nova-muted">
                  Use the reset token on the sign-in screen via the link below.
                </p>
              </>
            )}
          </div>
        )}

        <Button type="submit" variant="primary" size="md" full loading={busy} className="mt-1">
          {localMode === 'login' ? 'Sign in' : localMode === 'register' ? 'Create account' : 'Request reset'}
        </Button>
      </form>

      <div className="mt-4 flex flex-col items-center gap-2 text-[11.5px] text-nova-muted">
        {localMode === 'login' && (
          <>
            <button type="button" className="hover:text-nova-text" onClick={() => setLocalMode('forgot')}>
              Forgot password?
            </button>
            <p>
              New to NOVA?{' '}
              <button type="button" className="font-medium text-accent hover:underline" onClick={() => setLocalMode('register')}>
                Create an account
              </button>
            </p>
          </>
        )}
        {localMode === 'register' && (
          <p>
            Already have an account?{' '}
            <button type="button" className="font-medium text-accent hover:underline" onClick={() => setLocalMode('login')}>
              Sign in
            </button>
          </p>
        )}
        {localMode === 'forgot' && (
          <button type="button" className="hover:text-nova-text" onClick={() => setLocalMode('login')}>
            ← Back to sign in
          </button>
        )}
      </div>
      <div className="mt-4 flex items-center gap-1.5 rounded-lg border border-nova-line bg-white/[0.02] px-3 py-2 text-[10.5px] text-nova-muted">
        <ShieldCheck size={13} className="text-nova-green" />
        Passwords are hashed with bcrypt. This is a simulation — no real money is involved.
      </div>
      {busy && (
        <span className="pointer-events-none fixed bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-nova-line bg-[#171b25] px-3 py-1.5 text-[11px] text-nova-muted">
          <Loader2 size={12} className="animate-spin" /> Contacting NOVA API…
        </span>
      )}
    </Modal>
  );
}
