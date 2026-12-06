import { lazy, Suspense, useState, useEffect } from 'react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { api } from './api/client';
import { LayoutDashboard, Users, Radio, Shield, LogOut, Gift, Flag, FolderKanban } from 'lucide-react';

const OverviewTab = lazy(() => import('./components/OverviewTab'));
const RoomsTab = lazy(() => import('./components/RoomsTab'));
const UsersTab = lazy(() => import('./components/UsersTab'));
const GiftsTab = lazy(() => import('./components/GiftsTab'));
const ReportsTab = lazy(() => import('./components/ReportsTab'));
const ZonesTab = lazy(() => import('./components/ZonesTab'));

const queryClient = new QueryClient();

type AdminTab = 'overview' | 'rooms' | 'users' | 'gifts' | 'reports' | 'zones';

function AdminLogin({ onSuccess }: { onSuccess: () => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const { data } = await api.post('/auth/login', { username, password });
      if (data.user.globalRole !== 'SUPER_ADMIN') {
        setError('هذا الحساب لا يملك صلاحية مدير النظام');
        return;
      }
      localStorage.setItem('seechat_admin_token', data.accessToken);
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.message || 'فشل تسجيل الدخول');
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
            <Shield className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-white">لوحة إدارة SEEChat</h1>
            <p className="text-xs text-slate-400">دخول مدير النظام المنفصلة</p>
          </div>
        </div>
        {error && <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="اسم المستخدم" className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white" />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="كلمة المرور" className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white" />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm">دخول لوحة الإدارة</button>
        </form>
      </div>
    </div>
  );
}

function AdminDashboardContent({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<AdminTab>('overview');

  const { data: overview } = useQuery({ queryKey: ['admin-overview'], queryFn: async () => (await api.get('/admin/dashboard')).data, enabled: tab === 'overview' || tab === 'reports' });
  const { data: rooms = [] } = useQuery({ queryKey: ['admin-rooms'], queryFn: async () => (await api.get('/admin/rooms')).data, enabled: tab === 'rooms' });
  const { data: users = [] } = useQuery({ queryKey: ['admin-users'], queryFn: async () => (await api.get('/admin/users')).data, enabled: tab === 'users' });
  const { data: gifts = [] } = useQuery({ queryKey: ['admin-gifts'], queryFn: async () => (await api.get('/gifts/admin/all')).data, enabled: tab === 'gifts' });
  const { data: zones = [] } = useQuery({ queryKey: ['admin-zones'], queryFn: async () => (await api.get('/admin/zones')).data, enabled: tab === 'rooms' || tab === 'zones' });

  const pendingReports = overview?.stats?.pendingReports ?? 0;

  const navItems = [
    { id: 'overview' as const, label: 'نظرة عامة', icon: LayoutDashboard },
    { id: 'rooms' as const, label: 'الغرف والروتات', icon: Radio },
    { id: 'users' as const, label: 'إدارة الملفات', icon: Users },
    { id: 'gifts' as const, label: 'استوديو الهدايا', icon: Gift },
    { id: 'reports' as const, label: 'البلاغات الذكية', icon: Flag, badge: pendingReports },
    { id: 'zones' as const, label: 'أقسام الغرف', icon: FolderKanban },
  ];

  return (
    <div dir="rtl" className="min-h-screen flex bg-slate-950 text-slate-100">
      <aside className="w-64 shrink-0 bg-slate-900 border-l border-slate-800 flex flex-col p-4">
        <div className="flex items-center gap-2.5 px-2 pb-6 border-b border-slate-800">
          <Shield className="w-7 h-7 text-amber-400" />
          <div>
            <h1 className="font-extrabold text-lg text-white">SEEChat Admin</h1>
            <span className="text-xs text-slate-400">لوحة الإدارة العليا</span>
          </div>
        </div>
        <nav className="flex-1 mt-6 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-bold transition ${
                  tab === item.id ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </span>
                {item.badge ? (
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                    tab === item.id ? 'bg-slate-950 text-amber-400' : 'bg-rose-500 text-white'
                  }`}>
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
        <button onClick={onLogout} className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-bold text-rose-400 hover:bg-rose-500/10">
          <LogOut className="w-4 h-4" /><span>تسجيل الخروج</span>
        </button>
      </aside>

      <main className="flex-1 p-6 overflow-y-auto">
        <Suspense fallback={<div className="p-8 text-center text-slate-400">جاري تحميل القسم...</div>}>
          {tab === 'overview' && <OverviewTab overview={overview} onNavigate={setTab} />}
          {tab === 'rooms' && <RoomsTab rooms={rooms} zones={zones} />}
          {tab === 'users' && <UsersTab users={users} />}
          {tab === 'gifts' && <GiftsTab gifts={gifts} />}
          {tab === 'reports' && <ReportsTab />}
          {tab === 'zones' && <ZonesTab zones={zones} />}
        </Suspense>
      </main>
    </div>
  );
}

export default function App() {
  const [authed, setAuthed] = useState(Boolean(localStorage.getItem('seechat_admin_token')));
  useEffect(() => { setAuthed(Boolean(localStorage.getItem('seechat_admin_token'))); }, []);
  return (
    <QueryClientProvider client={queryClient}>
      {authed ? <AdminDashboardContent onLogout={() => { localStorage.removeItem('seechat_admin_token'); setAuthed(false); }} /> : <AdminLogin onSuccess={() => setAuthed(true)} />}
    </QueryClientProvider>
  );
}
