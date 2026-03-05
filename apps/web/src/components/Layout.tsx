import { Outlet, Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const nav = [
    { to: "/expenses", label: "Expenses" },
    { to: "/categories", label: "Categories" },
    { to: "/report", label: "Report" },
    { to: "/assistant", label: "Assistant" },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <header className="app-header">
        <Link to="/expenses" className="brand">
          Expense Tracker
        </Link>
        <nav>
          {nav.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              className={location.pathname === to ? "active" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="user">
          <span>{user?.email}</span>
          <button type="button" className="btn btn-sm" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
