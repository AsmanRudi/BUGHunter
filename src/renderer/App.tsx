import React, { useEffect, useState } from 'react';
import { Projects } from './pages/Projects';
import { Scanner } from './pages/Scanner';
import { Settings } from './pages/Settings';
import { Dashboard } from './pages/Dashboard';
import { Findings } from './pages/Findings';
import { Login } from './pages/Login';

const App: React.FC = () => {
  const [user, setUser] = useState<any>(null);
  const [license, setLicense] = useState<string>('FREE');
  const [pingResponse, setPingResponse] = useState<string>('Menunggu respon IPC...');
  const [activeTab, setActiveTab] = useState<'dashboard' | 'projects' | 'scanner' | 'findings' | 'settings'>('dashboard');

  useEffect(() => {
    const initApp = async () => {
      try {
        if (window.electronAPI) {
          const response = await window.electronAPI.ping();
          setPingResponse(response);
          
          // Load Theme globally
          const settings = await window.electronAPI.getSettings();
          if (settings?.theme) {
            if (settings.theme === 'dark') document.documentElement.classList.add('dark');
            else document.documentElement.classList.remove('dark');
          }
        } else {
          setPingResponse('Berjalan di browser (Tanpa IPC)');
        }
      } catch (e) {
        console.error(e);
      }
    };
    initApp();
  }, []);

  useEffect(() => {
    if (user) {
      window.electronAPI.getLicenseStatus().then(res => {
        if (res.success) setLicense(res.type || 'FREE');
      });
    }
  }, [user]);

  if (!user) {
    return <Login onLoginSuccess={(u) => setUser(u)} />;
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      <header className="border-b p-4 flex items-center justify-between bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
          <span className="text-primary">⚡</span> BugHunter Local 
          <span className={`text-xs ml-2 px-2 py-0.5 rounded tracking-widest font-black
            ${license === 'ENTERPRISE' ? 'bg-purple-500 text-white' :
              license === 'PRO' ? 'bg-blue-500 text-white' :
              'bg-gray-500 text-white'}
          `}>{license}</span>
        </h1>
        <div className="text-sm text-muted-foreground flex items-center space-x-4">
          <div className="flex items-center gap-2 bg-secondary/50 px-3 py-1.5 rounded-full border">
            <span className="w-2 h-2 rounded-full bg-green-500"></span>
            <span className="font-medium text-foreground">{user?.username}</span>
            <span className="text-xs px-2 py-0.5 bg-primary/20 text-primary rounded">{user?.role}</span>
          </div>
          <button 
            onClick={async () => {
              await window.electronAPI.logout();
              setUser(null);
            }}
            className="text-xs hover:text-red-400 transition-colors"
          >
            Logout
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="w-64 border-r bg-card/30 backdrop-blur p-4 space-y-2 flex flex-col">
          <nav className="space-y-1.5 flex-1">
            <button 
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${activeTab === 'dashboard' ? 'bg-primary text-primary-foreground shadow-md' : 'hover:bg-secondary/60 text-muted-foreground hover:text-foreground'}`}
            >
              Ringkasan
            </button>
            <button 
              onClick={() => setActiveTab('projects')}
              className={`w-full flex items-center px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${activeTab === 'projects' ? 'bg-primary text-primary-foreground shadow-md' : 'hover:bg-secondary/60 text-muted-foreground hover:text-foreground'}`}
            >
              Proyek & Ruang Lingkup
            </button>
            <button 
              onClick={() => setActiveTab('scanner')}
              className={`w-full flex items-center px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${activeTab === 'scanner' ? 'bg-primary text-primary-foreground shadow-md' : 'hover:bg-secondary/60 text-muted-foreground hover:text-foreground'}`}
            >
              Pemindai & Aset
            </button>
            <button 
              onClick={() => setActiveTab('findings')}
              className={`w-full flex items-center px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${activeTab === 'findings' ? 'bg-primary text-primary-foreground shadow-md' : 'hover:bg-secondary/60 text-muted-foreground hover:text-foreground'}`}
            >
              Temuan & Laporan
            </button>
            <button 
              onClick={() => setActiveTab('settings')}
              className={`w-full flex items-center px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${activeTab === 'settings' ? 'bg-primary text-primary-foreground shadow-md' : 'hover:bg-secondary/60 text-muted-foreground hover:text-foreground'}`}
            >
              Pengaturan
            </button>
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-8 overflow-y-auto bg-background/50">
          <div className="max-w-6xl mx-auto">
            {activeTab === 'dashboard' && <Dashboard />}
            {activeTab === 'projects' && <Projects />}
            {activeTab === 'scanner' && <Scanner />}
            {activeTab === 'findings' && <Findings />}
            {activeTab === 'settings' && <Settings />}
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;
