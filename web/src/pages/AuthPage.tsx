import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { CheckIcon, TicketIcon } from '../components/icons';

type Mode = 'login' | 'register';

export default function AuthPage() {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/';

  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) navigate(redirectTo, { replace: true });
  }, [user, navigate, redirectTo]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (mode === 'register' && password !== confirm) {
      setError('The two passwords do not match');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(email, password);
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong, please try again');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-stretch">
      <section className="relative hidden overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-10 text-white lg:block">
        <div className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/15">
            <TicketIcon className="h-5 w-5" />
          </span>
          <span className="text-lg font-bold">TicketDock</span>
        </div>
        <h1 className="mt-10 text-4xl font-bold leading-tight">
          Book the seats.
          <br />
          Skip the queue.
        </h1>
        <p className="mt-4 max-w-sm text-sm text-white/80">
          Concerts, conferences, sport and theatre across India. Real seats, live availability, free
          cancellation until the show starts.
        </p>
        <ul className="mt-8 space-y-3 text-sm text-white/90">
          {[
            'Live seat counts, no overselling',
            'Cancel in one tap before the event starts',
            'Admin tools for events and seat top-ups',
          ].map((item) => (
            <li key={item} className="flex items-center gap-2.5">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-white/15">
                <CheckIcon className="h-3.5 w-3.5" />
              </span>
              {item}
            </li>
          ))}
        </ul>
        <div className="pointer-events-none absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
      </section>

      <section className="card p-6 sm:p-8">
        <div className="flex rounded-xl bg-slate-100 p-1">
          {(['login', 'register'] as Mode[]).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setMode(value);
                setError(null);
              }}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                mode === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {value === 'login' ? 'Sign in' : 'Create account'}
            </button>
          ))}
        </div>

        <h2 className="mt-6 text-xl font-semibold text-slate-900">
          {mode === 'login' ? 'Welcome back' : 'Create your account'}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {mode === 'login'
            ? 'Sign in to book seats and manage your bookings.'
            : 'It takes a few seconds. You can book straight away.'}
        </p>

        <form className="mt-6 space-y-4" onSubmit={submit}>
          <div>
            <label className="label" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              className="input"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
              minLength={8}
              className="input"
              placeholder="At least 8 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          {mode === 'register' && (
            <div>
              <label className="label" htmlFor="confirm">
                Confirm password
              </label>
              <input
                id="confirm"
                type="password"
                autoComplete="new-password"
                required
                className="input"
                placeholder="Type it again"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
              />
            </div>
          )}

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">
              {error}
            </p>
          )}

          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <div className="mt-6 rounded-xl bg-slate-50 p-4 text-xs text-slate-500 ring-1 ring-slate-200">
          <p className="font-semibold uppercase tracking-wide text-slate-400">Demo logins</p>
          <p className="mt-2">
            Attendee: <span className="font-medium text-slate-700">adithya@example.com</span> /{' '}
            <span className="font-medium text-slate-700">Password123</span>
          </p>
          <p className="mt-1">
            Admin: <span className="font-medium text-slate-700">admin@incubyte.test</span> /{' '}
            <span className="font-medium text-slate-700">Admin@12345</span>
          </p>
        </div>
      </section>
    </div>
  );
}
