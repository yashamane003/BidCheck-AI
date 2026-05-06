import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "../ui/button";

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

export default function DashboardLayout({ eyebrow, title, description, navigation = [], children }) {
  const user = getStoredUser();
  const navigate = useNavigate();
  const location = useLocation();

  const activeSection = useMemo(() => {
    const path = location.pathname;
    return path || navigation[0]?.path || "";
  }, [location.pathname, navigation]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  const goTo = (path) => {
    if (!path) return;
    navigate(path);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="grid min-h-screen lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="w-64 flex-shrink-0 bg-slate-900 text-white lg:sticky lg:top-0 lg:h-screen">
          <div className="flex h-full flex-col px-4 py-6">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 text-white font-bold">B</div>
              <div>
                <div className="text-lg font-bold">BidCheck</div>
                <div className="text-xs text-slate-400">Bidder workspace</div>
              </div>
            </div>

            <nav className="flex flex-1 flex-col gap-2 overflow-auto" aria-label="Dashboard sections">
              {navigation.map((item) => (
                <button
                  key={item.path || item.id}
                  onClick={() => goTo(item.path)}
                  type="button"
                  className={`group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${
                    activeSection === item.path
                      ? "bg-slate-800 text-white"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-md bg-slate-700 text-xs font-semibold group-hover:bg-slate-600">{String(item.label || "").charAt(0)}</span>
                  <div className="flex flex-col items-start">
                    <span className="font-medium">{item.label}</span>
                    {item.description ? <span className="text-xs text-slate-400">{item.description}</span> : null}
                  </div>
                  {activeSection === item.path ? <span className="absolute left-0 top-1/2 -translate-y-1/2 h-8 w-1 rounded-r-md bg-blue-500" /> : null}
                </button>
              ))}
            </nav>

            <div className="mt-6 border-t border-slate-800 pt-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-slate-700 flex items-center justify-center text-sm font-semibold">{(user?.email || "?").charAt(0).toUpperCase()}</div>
                <div className="flex-1">
                  <div className="text-sm font-semibold truncate">{user?.name || user?.email || "Unknown user"}</div>
                  <div className="text-xs text-slate-400">{user?.role || "bidder"}</div>
                </div>
                <button onClick={handleLogout} className="rounded-md bg-white px-2 py-1 text-sm font-medium text-slate-900">Logout</button>
              </div>
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          <div className="h-screen overflow-auto">
            <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-800 bg-slate-900 px-6 py-3 text-white">
              <div>
                <h1 className="text-lg font-semibold">{title || "Bidder workspace"}</h1>
                {eyebrow ? <div className="text-xs text-slate-400">{eyebrow}</div> : null}
              </div>

              <div className="flex items-center gap-4">
                <button className="rounded-full p-2 text-slate-300 hover:bg-slate-800">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6 6 0 10-12 0v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                </button>

                <div className="flex items-center gap-3">
                  <div className="flex flex-col items-end">
                    <div className="text-sm font-medium">{user?.name || user?.email || "User"}</div>
                    <div className="text-xs text-slate-400">{user?.role || "Bidder"}</div>
                  </div>
                  <div className="h-9 w-9 rounded-full bg-slate-700 flex items-center justify-center text-sm font-semibold">{(user?.email || "?").charAt(0).toUpperCase()}</div>
                </div>
              </div>
            </header>

            <main className="mx-auto w-full max-w-7xl px-6 py-8 sm:px-8 lg:px-12">
              {children}
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}