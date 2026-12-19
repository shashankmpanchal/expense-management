import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const links = [
  { to: '/', label: 'Dashboard', icon: '📊', end: true },
  { to: '/expenses', label: 'Expenses', icon: '💸' },
  { to: '/banks', label: 'Bank Accounts', icon: '🏦' },
  { to: '/categories', label: 'Categories', icon: '🏷️' },
  { to: '/reports', label: 'Reports', icon: '📑' },
  { to: '/profile', label: 'Profile', icon: '👤' },
  { to: '/recurring', label: 'Recurring', icon: '📑' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">
          <span className="brand-logo">₹</span>
          Expense Manager
        </div>
        <nav className="nav" onClick={() => setOpen(false)}>
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end}>
              <span className="icon">{l.icon}</span>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-user">
          <div className="name">{user?.name}</div>
          <div className="email">{user?.email}</div>
          <button className="btn btn-ghost btn-sm" onClick={handleLogout}>Log out</button>
        </div>
      </aside>

      <main className="main">
        <div className="topbar-mobile">
          <button onClick={() => setOpen((o) => !o)} aria-label="Toggle menu">☰</button>
          <strong>Expense Manager</strong>
        </div>
        <Outlet />
      </main>
    </div>
  );
}
