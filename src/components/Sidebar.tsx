import {
  Clapperboard,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  UserCircle2,
  X,
} from 'lucide-react';
import type { UserProfile } from '../types/nexos';

export type AppSection = 'dashboard' | 'projects' | 'settings' | 'profile';

interface SidebarProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  onNewProject: () => void;
  onSignOut: () => void;
  profile: UserProfile | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: AppSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Painel Geral', icon: LayoutDashboard },
  { id: 'projects', label: 'Meus Projetos', icon: FolderKanban },
  { id: 'settings', label: 'Configurações', icon: Settings },
  { id: 'profile', label: 'Perfil e Uso', icon: UserCircle2 },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  onNewProject,
  onSignOut,
  profile,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navContent = (
    <div className="flex flex-col h-full bg-[#0D0D11] border-r border-zinc-800/90 w-64">
      <div className="px-5 py-5 flex items-center justify-between border-b border-zinc-800/80">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <div className="w-7 h-7 rounded-md bg-violet-600 flex items-center justify-center text-white">
            <Clapperboard className="w-4 h-4" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-white">
            NEXOS VIDEO AI
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fechar menu"
          className="lg:hidden p-1.5 text-zinc-400 hover:text-white rounded-md"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4">
        <button
          type="button"
          onClick={() => {
            onNewProject();
            onCloseMobile();
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Projeto</span>
        </button>
      </div>

      <nav className="flex-1 px-3 space-y-1" aria-label="Navegação principal">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-violet-600/15 text-violet-300 border border-violet-500/30'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 border border-transparent'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-zinc-800/80 space-y-3">
        {profile && (
          <button
            type="button"
            onClick={() => {
              onSelectSection('profile');
              onCloseMobile();
            }}
            className="w-full flex items-center gap-3 text-left p-2 rounded-lg hover:bg-zinc-900 transition-colors cursor-pointer"
          >
            {profile.photoURL ? (
              <img
                src={profile.photoURL}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-zinc-700 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-xs font-semibold text-zinc-200 shrink-0">
                {profile.displayName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-zinc-100 truncate">{profile.displayName}</p>
              <p className="text-[11px] text-zinc-500 truncate">{profile.email}</p>
            </div>
          </button>
        )}
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-400 hover:text-rose-400 hover:bg-zinc-900 rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sair da conta</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{navContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
