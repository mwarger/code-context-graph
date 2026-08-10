import { Link, Outlet } from "react-router-dom";

export function AppShell() {
  return (
    <div className="app">
      <nav className="topnav">
        <Link to="/" className="brand">
          TinyDesk
        </Link>
        <div className="nav-links">
          <Link to="/">Tickets</Link>
          <Link to="/users">Users</Link>
        </div>
        <span className="nav-note muted">code-context-graph demo</span>
      </nav>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
