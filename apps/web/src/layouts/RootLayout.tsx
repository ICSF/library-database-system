import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';


export function RootLayout() {
  const { session } = useAuth();

  return (
    <div className="site-shell">
      <header className="topbar">
        <Link className="brand" to="/" aria-label="Library database home">
          Library Database
        </Link>
        <span className="tagline">Imperial Sci-fi Fantasy Society</span>
      </header>

      {session ? (
        <Outlet />
      ) : (
        <div className="site-layout">
          <aside className="menubar">
            <nav aria-label="Main navigation">
              <Link to="/login">Log in</Link>
            </nav>
          </aside>

          <main className="main-content">
            <Outlet />
          </main>
        </div>
      )}
    </div>
  );
}
