import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "./ui/button";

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
    <header className="sticky top-0 z-40 mx-auto mt-4 flex w-[min(1120px,calc(100%-2rem))] items-center justify-between gap-4 rounded-[1.25rem] border border-slate-200 bg-white/85 px-4 py-3 shadow-sm backdrop-blur-xl">
      <div className="flex flex-col gap-0.5">
        <span className="text-[0.72rem] uppercase tracking-[0.12em] text-slate-500">CRPF procurement workspace</span>
        <span className="text-base font-bold text-slate-900">Tender evaluation</span>
      </div>

      <nav className="flex flex-wrap items-center gap-2">
        {navLinks.map((link) => (
          <Link
            key={`${link.to}-${link.label}`}
            className={
              location.pathname === link.to
                ? "inline-flex items-center rounded-full bg-slate-100 px-4 py-2 text-sm font-medium text-slate-900 transition hover:bg-slate-200"
                : "inline-flex items-center rounded-full px-4 py-2 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            }
            to={link.to}
          >
            {link.label}
          </Link>
        ))}
      </nav>

      <div className="flex items-center gap-3">
        <span className="hidden text-sm text-slate-500 md:inline">{user?.email || "Unknown user"}</span>
        <Button onClick={handleLogout} type="button" variant="secondary">
          Logout
        </Button>
      </div>
    </header>
  );
}
