import { Outlet, NavLink } from 'react-router-dom';

const navItems = [
  { to: '/', label: 'Sessions', icon: '◉' },
  { to: '/settings', label: 'Settings', icon: '⚙' },
  { to: '/debug', label: 'Debug', icon: '⬡' },
];

export default function Layout() {
  return (
    <div className="min-h-screen flex bg-surface-50 text-surface-900">
      {/* Sidebar */}
      <aside className="w-64 border-r border-surface-200 bg-white flex flex-col shrink-0">
        {/* Logo */}
        <div className="p-6 border-b border-surface-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl gradient-bg flex items-center justify-center font-bold text-white text-sm shadow-md">
              LM
            </div>
            <div>
              <h1 className="text-lg font-bold gradient-text">Lazymeet</h1>
              <p className="text-[11px] text-surface-700 -mt-0.5">Meeting Intelligence</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-2">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-full text-sm font-medium transition-all duration-300 ${
                  isActive
                    ? 'bg-primary-50 text-primary-700'
                    : 'text-surface-700 hover:text-surface-900 hover:bg-surface-100 hover:translate-x-1'
                }`
              }
            >
              <span className={`text-base ${item.to === '/' && 'text-primary-500'}`}>{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-surface-200">
          <p className="text-[10px] text-surface-700 text-center font-medium">
            Lazymeet v1.0.0 &middot; Local Mode
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto bg-surface-50">
        <div className="max-w-7xl mx-auto p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
