import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Briefcase,
  Building2,
  Compass,
  CreditCard,
  FileCheck,
  FileText,
  FolderOpen,
  Globe,
  HardDrive,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Newspaper,
  Package,
  PhoneCall,
  Radio,
  Search,
  Settings,
  Share2,
  Sparkles,
  Tag,
  Tv,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { usePortal } from '../../context/PortalContext';
import { OFFICIAL_LOGO_URL } from '../../data/seedCatalog';
import { AdminDashboard } from './AdminDashboard';
import { AdminMediaManager } from './AdminMediaManager';
import { AdminModules } from './AdminModules';
import { AdminNewsEditor } from './AdminNewsEditor';
import { AdminReports } from './AdminReports';

const ADMIN_MENU_ITEMS = [
  { id: 'dashboard', label: '1. Dashboard', icon: LayoutDashboard },
  { id: 'relatorios', label: '2. Relatórios', icon: BarChart3 },
  { id: 'noticias', label: '3. Notícias', icon: Newspaper },
  { id: 'voz-do-povo', label: 'A Voz do Povo', icon: MessageSquare },
  { id: 'categorias', label: '4. Categorias', icon: FolderOpen },
  { id: 'midia', label: '5. Gerenciador de mídia', icon: ImageIcon },
  { id: 'radio', label: '6. Web Rádio', icon: Radio },
  { id: 'tv', label: '7. Web TV', icon: Tv },
  { id: 'redes', label: '8. Redes sociais', icon: Share2 },
  { id: 'empresas', label: '9. Empresas', icon: Building2 },
  { id: 'guia', label: '10. Guia comercial', icon: Building2 },
  { id: 'turismo', label: '11. Turismo', icon: Compass },
  { id: 'restaurantes', label: '12. Restaurantes', icon: Utensils },
  { id: 'cardapios', label: '13. Cardápios', icon: Utensils },
  { id: 'empregos', label: '14. Empregos', icon: Briefcase },
  { id: 'curriculos', label: '15. Currículos', icon: FileText },
  { id: 'classificados', label: '16. Classificados', icon: Tag },
  { id: 'banners', label: '17. Banners', icon: Megaphone },
  { id: 'publicidade', label: '18. Publicidade', icon: Megaphone },
  { id: 'planos', label: '19. Planos comerciais', icon: Package },
  { id: 'assinaturas', label: '20. Assinaturas', icon: FileCheck },
  { id: 'pagamentos', label: '21. Pagamentos', icon: CreditCard },
  { id: 'clientes', label: '22. Clientes', icon: Users },
  { id: 'crm', label: '23. CRM comercial', icon: Users },
  { id: 'usuarios', label: '24. Usuários', icon: Users },
  { id: 'comentarios', label: '25. Comentários', icon: MessageSquare },
  { id: 'utilidade', label: '26. Utilidade pública', icon: PhoneCall },
  { id: 'ia', label: '27. Inteligência artificial', icon: Sparkles },
  { id: 'seo', label: '28. SEO', icon: Search },
  { id: 'blob', label: '29. Armazenamento Vercel Blob', icon: HardDrive },
  { id: 'configuracoes', label: '30. Configurações', icon: Settings },
  { id: 'seguranca', label: '31. Segurança', icon: Lock },
  { id: 'logs', label: '32. Logs do sistema', icon: Activity },
];

export const AdminShell: React.FC<{ onExitToPortal: () => void }> = ({ onExitToPortal }) => {
  const {
    state,
    adminSession,
    firebaseUser,
    logoutAll,
    signInWithGoogleAdmin,
    refreshAdminData,
    pendingSyncCount,
    syncPendingToCloudNow,
    lastFirestoreError,
  } = usePortal();
  const [activeId, setActiveId] = useState('dashboard');

  const pendingVozCount = state.comments.filter(
    (c) => c.newsId === 'voz-do-povo' && c.status === 'pending'
  ).length;
  const pendingCommentsCount = state.comments.filter(
    (c) => c.newsId !== 'voz-do-povo' && c.status === 'pending'
  ).length;
  const getPendingBadge = (id: string) => {
    if (id === 'voz-do-povo') return pendingVozCount;
    if (id === 'comentarios') return pendingCommentsCount;
    return 0;
  };
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudFeedback, setCloudFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (firebaseUser) {
      void refreshAdminData();
    }
  }, [firebaseUser, refreshAdminData]);

  const handleConnectGoogleCloud = async () => {
    setCloudBusy(true);
    setCloudFeedback(null);
    try {
      await signInWithGoogleAdmin();
      setCloudFeedback('Conta Google conectada! Todas as alterações serão gravadas permanentemente no banco.');
    } catch (err) {
      setCloudFeedback(
        err instanceof Error ? err.message : 'Não foi possível conectar com o Google.'
      );
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSyncPendingNow = async () => {
    setCloudBusy(true);
    setCloudFeedback(null);
    try {
      const res = await syncPendingToCloudNow();
      if (res.failed > 0) {
        setCloudFeedback(`${res.synced} sincronizada(s), ${res.failed} pendente(s).`);
      } else {
        setCloudFeedback('Todas as alterações pendentes foram gravadas no banco permanente!');
      }
    } catch (err) {
      setCloudFeedback(
        err instanceof Error ? err.message : 'Falha ao enviar alterações para o banco.'
      );
    } finally {
      setCloudBusy(false);
    }
  };

  const currentItem = ADMIN_MENU_ITEMS.find((m) => m.id === activeId) || ADMIN_MENU_ITEMS[0];
  const actorEmail = firebaseUser?.email || adminSession?.email || 'admin@x.com';

  const renderContent = () => {
    if (activeId === 'dashboard') return <AdminDashboard />;
    if (activeId === 'relatorios') return <AdminReports />;
    if (activeId === 'noticias') return <AdminNewsEditor />;
    if (activeId === 'midia') return <AdminMediaManager />;
    if (activeId === 'blob') return <AdminMediaManager storageOnly />;
    return <AdminModules sectionId={activeId} />;
  };

  return (
    <div className="min-h-screen bg-[#F3F6F4] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 bg-[#006a4f] text-white flex-col shrink-0 no-print">
        <div className="p-5 border-b border-emerald-800/70 space-y-2.5">
          <div className="inline-flex items-center bg-white/95 px-2.5 py-1.5 rounded-lg shadow-sm">
            <img
              src={OFFICIAL_LOGO_URL}
              alt="Folha Serrana TV"
              referrerPolicy="no-referrer"
              className="h-10 w-auto max-w-[190px] object-contain bg-transparent select-none"
            />
          </div>
          <p className="text-[10px] uppercase tracking-widest text-emerald-300 font-semibold">
            Painel Administrativo
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
          {ADMIN_MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeId === item.id;
            const badgeCount = getPendingBadge(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveId(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors ${
                  active
                    ? 'bg-white text-[#006a4f] font-semibold'
                    : 'text-emerald-100/90 hover:bg-emerald-900/70'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate flex-1">{item.label}</span>
                {badgeCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-bold rounded-full tabular-nums ${
                      active ? 'bg-[#ff5200] text-white' : 'bg-[#ff5200] text-white'
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-emerald-800/70 space-y-2">
          <button
            type="button"
            onClick={onExitToPortal}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-emerald-100 hover:bg-emerald-900/70 rounded-lg"
          >
            <Globe className="w-3.5 h-3.5" />
            Ver Portal Público
          </button>
          <button
            type="button"
            onClick={async () => {
              await logoutAll();
              onExitToPortal();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-200 hover:bg-red-950/60 rounded-lg"
          >
            <LogOut className="w-3.5 h-3.5" />
            Encerrar Sessão
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 w-72 bg-[#006a4f] text-white h-full flex flex-col">
            <div className="p-4 flex justify-between items-center border-b border-emerald-800">
              <span className="font-editorial font-bold">Menu Administrativo</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
              {ADMIN_MENU_ITEMS.map((item) => {
                const Icon = item.icon;
                const badgeCount = getPendingBadge(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveId(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-left ${
                      activeId === item.id ? 'bg-white text-[#006a4f] font-semibold' : 'text-emerald-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate flex-1">{item.label}</span>
                    {badgeCount > 0 && (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-[#ff5200] text-white tabular-nums">
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-stone-200 h-14 px-4 md:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-stone-700 hover:bg-stone-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs text-stone-500">
              Administração / <strong className="text-stone-900">{currentItem.label}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            {firebaseUser ? (
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 text-[#006a4f] border border-emerald-200 font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Nuvem em Tempo Real
              </span>
            ) : (
              <button
                type="button"
                disabled={cloudBusy}
                onClick={() => void handleConnectGoogleCloud()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-semibold transition-colors disabled:opacity-60"
                title="Conecte sua conta Google proprietária para publicar alterações na nuvem para todos os dispositivos"
              >
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span className="hidden sm:inline">Sincronizar Nuvem (Google)</span>
                <span className="sm:hidden">Conectar Banco</span>
              </button>
            )}
            <span className="hidden sm:inline text-stone-600">{actorEmail}</span>
            <button
              type="button"
              onClick={onExitToPortal}
              className="px-3 py-1.5 border border-stone-200 rounded-lg hover:bg-stone-50 font-medium"
            >
              Ver Site
            </button>
          </div>
        </header>

        {(!firebaseUser || pendingSyncCount > 0 || lastFirestoreError || cloudFeedback) && (
          <div className="px-4 md:px-6 pt-3 max-w-[1400px] w-full mx-auto space-y-2 no-print">
            {!firebaseUser && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
                <span>
                  <strong>Modo sessão local:</strong> conecte sua conta Google proprietária para gravar adições, edições e exclusões permanentemente no banco de dados (para aparecer em todos os celulares e computadores).
                  {pendingSyncCount > 0 ? ` (${pendingSyncCount} alteração(ões) aguardando envio)` : ''}
                </span>
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={() => void handleConnectGoogleCloud()}
                  className="px-3 py-1.5 bg-[#006a4f] hover:bg-[#205d39] text-white font-semibold rounded-lg disabled:opacity-60"
                >
                  {cloudBusy ? 'Conectando...' : 'Conectar Google & Salvar no Banco'}
                </button>
              </div>
            )}

            {firebaseUser && pendingSyncCount > 0 && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
                <span>
                  Existem <strong>{pendingSyncCount}</strong> alteração(ões) pendente(s) para envio ao banco de dados.
                </span>
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={() => void handleSyncPendingNow()}
                  className="px-3 py-1.5 bg-[#006a4f] hover:bg-[#205d39] text-white font-semibold rounded-lg disabled:opacity-60"
                >
                  {cloudBusy ? 'Sincronizando...' : `Sincronizar Agora (${pendingSyncCount})`}
                </button>
              </div>
            )}

            {lastFirestoreError && (
              <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-2 text-xs text-red-800">
                <strong>Aviso do banco de dados:</strong> {lastFirestoreError}
              </div>
            )}

            {cloudFeedback && (
              <div className="bg-stone-100 border border-stone-200 rounded-xl px-4 py-2 flex items-center justify-between gap-2 text-xs text-stone-800">
                <span>{cloudFeedback}</span>
                <button
                  type="button"
                  onClick={() => setCloudFeedback(null)}
                  className="font-semibold underline"
                >
                  Fechar
                </button>
              </div>
            )}
          </div>
        )}

        <main className="flex-1 p-4 md:p-6 max-w-[1400px] w-full mx-auto">
          {renderContent()}
        </main>
      </div>
    </div>
  );
};
