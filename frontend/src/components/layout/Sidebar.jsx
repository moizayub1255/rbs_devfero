import { NavLink } from 'react-router-dom';
import { LogOut, Boxes, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminNav, employeeNav } from './navConfig';

export default function Sidebar({ mobileOpen, onCloseMobile }) {
  const { user, isAdminLike, can, logout } = useAuth();
  const nav = isAdminLike ? adminNav : employeeNav;

  return (
    <>
      {mobileOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={onCloseMobile} />
      )}
      <aside
        className={`app-sidebar fixed lg:sticky top-0 z-50 lg:z-0 h-screen w-72 shrink-0 bg-gradient-to-br from-[#3538D6] via-[#2F32B3] to-[#24266F] dark:from-[#25286F] dark:via-[#1B1D55] dark:to-[#12143B] text-white border-r border-white/15
        flex flex-col transition-transform duration-200 ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="flex items-center justify-between px-5 h-16 border-b border-white/15">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-white/15 text-white flex items-center justify-center">
              <Boxes size={18} />
            </div>
            <div className="leading-tight">
              <p className="font-display font-bold text-white text-sm">Royal Business Solution</p>
              {/* <p className="text-[11px] text-slate-400"></p> */}
            </div>
          </div>
          <button className="lg:hidden btn-ghost !p-1.5 text-white hover:bg-white/10 hover:text-white" onClick={onCloseMobile}><X size={18} /></button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3">
          {nav.map((section, idx) => {
            const items = section.items.filter((i) => can(i.perm));
            if (!items.length) return null;
            return (
              <div key={idx}>
                {section.section && <p className="sidebar-section-title">{section.section}</p>}
                <div className="space-y-1">
                  {items.map((item) => (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={onCloseMobile}
                      className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                    >
                      <item.icon size={17} strokeWidth={2} />
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/15">
          <div className="flex items-center gap-2.5 px-2 py-2 mb-1 rounded-xl bg-white/[0.06]">
            <div className="h-9 w-9 rounded-full bg-white/15 text-white flex items-center justify-center font-semibold text-sm shrink-0">
              {user?.full_name?.[0]?.toUpperCase() || '?'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user?.full_name}</p>
              <p className="text-[11px] text-white/65 capitalize truncate">{user?.role} · {user?.department}</p>
            </div>
          </div>
          <button onClick={logout} className="sidebar-link w-full text-red-500 hover:bg-red-500/10">
            <LogOut size={17} /> Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}
