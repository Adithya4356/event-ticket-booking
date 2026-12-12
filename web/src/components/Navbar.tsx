import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { TicketIcon } from './icons';

const linkClass = ({ isActive }: { isActive: boolean }): string =>
  `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-600 to-fuchsia-600 text-white shadow-sm">
            <TicketIcon className="h-5 w-5" />
          </span>
          <span className="text-base font-bold tracking-tight text-slate-900">TicketDock</span>
        </Link>

        <nav className="hidden items-center gap-1 sm:flex">
          <NavLink to="/" end className={linkClass}>
            Events
          </NavLink>
          {user && (
            <NavLink to="/bookings" className={linkClass}>
              My bookings
            </NavLink>
          )}
          {user?.role === 'admin' && (
            <NavLink to="/admin" className={linkClass}>
              Admin
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <span className="hidden max-w-[13rem] truncate text-sm text-slate-500 md:block">
                {user.email}
              </span>
              <button
                type="button"
                className="btn-ghost !px-3 !py-2"
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
              >
                Sign out
              </button>
            </>
          ) : (
            <Link to="/login" className="btn-primary !px-4 !py-2">
              Sign in
            </Link>
          )}
        </div>
      </div>

      <nav className="flex items-center gap-1 overflow-x-auto border-t border-slate-200/70 px-3 py-2 sm:hidden">
        <NavLink to="/" end className={linkClass}>
          Events
        </NavLink>
        {user && (
          <NavLink to="/bookings" className={linkClass}>
            My bookings
          </NavLink>
        )}
        {user?.role === 'admin' && (
          <NavLink to="/admin" className={linkClass}>
            Admin
          </NavLink>
        )}
      </nav>
    </header>
  );
}
