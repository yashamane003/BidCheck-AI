import { Link, useLocation, useNavigate } from "react-router-dom";

function getStoredUser() {
  const stored = localStorage.getItem("user");

  if (!stored) {
    return null;
  }

  try {
    return JSON.parse(stored);
  } catch {
    return null;
  }
}

export default function Navbar() {
  const user = getStoredUser();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  const navLinks =
    user?.role === "admin"
      ? [
          { to: "/admin", label: "Dashboard" },
          { to: "/admin", label: "Tenders" },
        ]
      : [{ to: "/dashboard", label: "Tenders" }];

  return (
    <header className="navbar">
      <div className="navbar__brand">CRPF Tender Evaluation</div>
      <nav className="navbar__links">
        {navLinks.map((link) => (
          <Link
            key={`${link.to}-${link.label}`}
            className={location.pathname === link.to ? "navbar__link navbar__link--active" : "navbar__link"}
            to={link.to}
          >
            {link.label}
          </Link>
        ))}
      </nav>
      <div className="navbar__actions">
        <span className="navbar__email">{user?.email || "Unknown user"}</span>
        <button className="button button--secondary" onClick={handleLogout} type="button">
          Logout
        </button>
      </div>
    </header>
  );
}
