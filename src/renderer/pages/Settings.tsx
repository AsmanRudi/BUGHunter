import React, { useEffect, useState } from 'react';

export const Settings = () => {
  const [activeTab, setActiveTab] = useState<'general' | 'report' | 'team' | 'license' | 'benchmark'>('general');
  const [settings, setSettings] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [users, setUsers] = useState<any[]>([]);
  const [organizations, setOrganizations] = useState<any[]>([]);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('ANALYST');
  
  // Licensing State
  const [licenseStatus, setLicenseStatus] = useState<any>(null);
  const [inputLicenseKey, setInputLicenseKey] = useState('');
  
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [assignments, setAssignments] = useState<any[]>([]);
  const [selectedOrgToAssign, setSelectedOrgToAssign] = useState('');

  const loadSettings = async () => {
    const data = await window.electronAPI.getSettings();
    setSettings(data);
  };

  const loadTeamData = async () => {
    const res = await window.electronAPI.getUsers();
    if (res.success) setUsers(res.users || []);
    
    const orgs = await window.electronAPI.getOrganizations();
    setOrganizations(orgs);
  };

  const loadLicense = async () => {
    const res = await window.electronAPI.getLicenseStatus();
    if (res.success) setLicenseStatus(res);
  };

  useEffect(() => {
    loadSettings();
    loadLicense();
  }, []);

  useEffect(() => {
    if (activeTab === 'team') {
      loadTeamData();
    }
  }, [activeTab]);

  useEffect(() => {
    const loadAssignments = async () => {
      if (selectedUserId) {
        const res = await window.electronAPI.getAssignments(selectedUserId);
        if (res.success) setAssignments(res.assignments || []);
      } else {
        setAssignments([]);
      }
    };
    loadAssignments();
  }, [selectedUserId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await window.electronAPI.saveSettings({
        globalScanDelay: parseInt(settings.globalScanDelay),
        theme: settings.theme,
        sensitiveData: settings.sensitiveData,
        openAiApiKey: settings.openAiApiKey,
        reportTitle: settings.reportTitle,
        reportLogo: settings.reportLogo
      });
      
      // Update DOM instantly
      if (settings.theme === 'dark') document.documentElement.classList.add('dark');
      else document.documentElement.classList.remove('dark');
      
      alert('Pengaturan berhasil disimpan dengan aman!');
    } catch (err: any) {
      alert('Gagal menyimpan pengaturan: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername || !newPassword) return;
    const res = await window.electronAPI.createUser(newUsername, newPassword, newRole);
    if (res.success) {
      setNewUsername('');
      setNewPassword('');
      loadTeamData();
    } else {
      alert('Gagal: ' + res.reason);
    }
  };

  const handleDeleteUser = async (id: string) => {
    if(confirm('Hapus pengguna ini?')) {
      const res = await window.electronAPI.deleteUser(id);
      if(res.success) loadTeamData();
      else alert('Gagal: ' + res.reason);
    }
  };

  const handleAssignOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || !selectedOrgToAssign) return;
    const res = await window.electronAPI.assignUser(selectedUserId, selectedOrgToAssign);
    if (res.success) {
      const aRes = await window.electronAPI.getAssignments(selectedUserId);
      if (aRes.success) setAssignments(aRes.assignments || []);
    } else {
      alert('Gagal: ' + res.reason);
    }
  };

  const handleUnassignOrg = async (orgId: string) => {
    if (!selectedUserId) return;
    const res = await window.electronAPI.unassignUser(selectedUserId, orgId);
    if (res.success) {
      const aRes = await window.electronAPI.getAssignments(selectedUserId);
      if (aRes.success) setAssignments(aRes.assignments || []);
    }
  };

  const handleActivateLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputLicenseKey) return;
    const res = await window.electronAPI.activateLicense(inputLicenseKey);
    if (res.success) {
      alert(`Berhasil diaktivasi sebagai ${res.type}`);
      loadLicense();
      setInputLicenseKey('');
    } else {
      alert('Gagal: ' + res.reason);
    }
  };

  if (!settings) return <div className="p-8">Memuat pengaturan...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold tracking-tight">Pengaturan Sistem</h2>
      </div>

      <div className="flex border-b mb-6 overflow-x-auto">
        <button onClick={() => setActiveTab('general')} className={`px-4 py-2 font-medium border-b-2 whitespace-nowrap ${activeTab === 'general' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'}`}>Umum</button>
        <button onClick={() => setActiveTab('report')} className={`px-4 py-2 font-medium border-b-2 whitespace-nowrap ${activeTab === 'report' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'}`}>Branding Laporan</button>
        <button onClick={() => setActiveTab('team')} className={`px-4 py-2 font-medium border-b-2 whitespace-nowrap ${activeTab === 'team' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'}`}>Manajemen Tim</button>
        <button onClick={() => setActiveTab('license')} className={`px-4 py-2 font-medium border-b-2 whitespace-nowrap ${activeTab === 'license' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'}`}>Lisensi & Penagihan</button>
        <button onClick={() => setActiveTab('benchmark')} className={`px-4 py-2 font-medium border-b-2 whitespace-nowrap ${activeTab === 'benchmark' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'}`}>OWASP Benchmark</button>
      </div>

      {activeTab === 'general' && (
        <div className="p-6 border rounded-lg bg-card max-w-2xl">
          <form onSubmit={handleSave} className="space-y-6">
            <div className="space-y-2 border-b pb-4">
              <h3 className="font-semibold text-lg">Umum</h3>
              <div>
                <label className="block text-sm font-medium mb-1">Tema UI</label>
                <select 
                  value={settings.theme}
                  onChange={e => setSettings({...settings, theme: e.target.value})}
                  className="w-full p-2 rounded bg-background border text-sm"
                >
                  <option value="dark">Gelap (Default)</option>
                  <option value="light">Terang</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 border-b pb-4">
              <h3 className="font-semibold text-lg">Mesin Pemindai</h3>
              <div>
                <label className="block text-sm font-medium mb-1">Jeda Pemindaian Global (Scan Delay - ms)</label>
                <input 
                  type="number"
                  min="0"
                  value={settings.globalScanDelay}
                  onChange={e => setSettings({...settings, globalScanDelay: e.target.value})}
                  className="w-full p-2 rounded bg-background border text-sm"
                />
              </div>
            </div>

            <div className="space-y-2 border-b pb-4">
              <h3 className="font-semibold text-lg">Perlindungan Data</h3>
              <div>
                <label className="block text-sm font-medium mb-1">Token API Rahasia</label>
                <input 
                  type="password"
                  value={settings.sensitiveData || ''}
                  onChange={e => setSettings({...settings, sensitiveData: e.target.value})}
                  className="w-full p-2 rounded bg-background border text-sm"
                />
              </div>
            </div>

            <div className="space-y-2 border-b pb-4">
              <h3 className="font-semibold text-lg">Konfigurasi AI (Phase 18)</h3>
              <div>
                <label className="block text-sm font-medium mb-1">OpenAI API Key (BYOK)</label>
                <p className="text-xs text-muted-foreground mb-2">
                  Digunakan untuk fitur "AI Security Analyst". Kunci ini disimpan secara lokal dan hanya dikirim ke server OpenAI saat Anda menganalisis kerentanan.
                </p>
                <input 
                  type="password"
                  placeholder="sk-..."
                  value={settings.openAiApiKey || ''}
                  onChange={e => setSettings({...settings, openAiApiKey: e.target.value})}
                  className="w-full p-2 rounded bg-background border text-sm"
                />
              </div>
            </div>

            <button type="submit" disabled={saving} className="px-6 py-2 bg-primary text-primary-foreground rounded font-medium text-sm disabled:opacity-50">
              {saving ? 'Menyimpan...' : 'Simpan Konfigurasi'}
            </button>
          </form>
        </div>
      )}

      {activeTab === 'report' && (
        <div className="p-6 border rounded-lg bg-card max-w-2xl">
          <form onSubmit={handleSave} className="space-y-6">
            <div>
              <label className="block text-sm font-medium mb-1">Judul Laporan</label>
              <input type="text" value={settings.reportTitle || ''} onChange={e => setSettings({...settings, reportTitle: e.target.value})} className="w-full p-2 rounded bg-background border text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Logo Kustom</label>
              <input type="file" accept="image/*" onChange={e => {
                const file = e.target.files?.[0];
                if (file) {
                  const reader = new FileReader();
                  reader.onloadend = () => setSettings({...settings, reportLogo: reader.result as string});
                  reader.readAsDataURL(file);
                }
              }} className="w-full p-2 rounded bg-background border text-sm" />
              {settings.reportLogo && (
                <div className="mt-2">
                  <img src={settings.reportLogo} alt="Logo" className="max-h-16 rounded border bg-white" />
                  <button type="button" onClick={() => setSettings({...settings, reportLogo: null})} className="text-xs text-red-500 mt-1 hover:underline">Hapus Logo</button>
                </div>
              )}
            </div>
            <button type="submit" disabled={saving} className="px-6 py-2 bg-primary text-primary-foreground rounded font-medium text-sm disabled:opacity-50">
              {saving ? 'Menyimpan...' : 'Simpan Konfigurasi'}
            </button>
          </form>
        </div>
      )}

      {activeTab === 'team' && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <div className="p-4 border rounded-lg bg-card">
              <h3 className="font-semibold mb-4 border-b pb-2">Buat Pengguna Baru</h3>
              <form onSubmit={handleCreateUser} className="space-y-3">
                <input type="text" placeholder="Username" value={newUsername} onChange={e => setNewUsername(e.target.value)} className="w-full p-2 text-sm bg-background border rounded" required />
                <input type="password" placeholder="Password" value={newPassword} onChange={e => setNewPassword(e.target.value)} className="w-full p-2 text-sm bg-background border rounded" required />
                <select value={newRole} onChange={e => setNewRole(e.target.value)} className="w-full p-2 text-sm bg-background border rounded">
                  <option value="ANALYST">ANALYST (Hanya Klien yang Ditugaskan)</option>
                  <option value="VIEWER">VIEWER (Baca Saja Klien Tertentu)</option>
                  <option value="ADMIN">ADMIN (Akses Penuh Semua Klien)</option>
                  <option value="OWNER">OWNER</option>
                </select>
                <button type="submit" className="w-full py-2 bg-primary text-primary-foreground rounded text-sm font-medium">Buat Akun</button>
              </form>
            </div>

            <div className="p-4 border rounded-lg bg-card">
              <h3 className="font-semibold mb-2">Daftar Pengguna</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {users.map((u: any) => (
                  <div key={u.id} 
                    onClick={() => setSelectedUserId(u.id)}
                    className={`p-3 border rounded text-sm flex justify-between items-center cursor-pointer ${selectedUserId === u.id ? 'border-primary bg-primary/5' : 'bg-background hover:bg-secondary/20'}`}
                  >
                    <div>
                      <div className="font-semibold">{u.username}</div>
                      <div className="text-xs text-muted-foreground">{u.role}</div>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); handleDeleteUser(u.id); }} className="text-red-500 hover:bg-red-500/10 px-2 py-1 rounded text-xs transition">Hapus</button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="p-4 border rounded-lg bg-card min-h-[400px]">
            <h3 className="font-semibold mb-4 border-b pb-2">Penugasan Klien (Multi-tenant)</h3>
            {!selectedUserId ? (
              <div className="text-center text-sm text-muted-foreground mt-10 p-4 border border-dashed rounded">
                Pilih pengguna dari daftar di sebelah kiri untuk mengelola akses organisasi mereka.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="text-sm">
                  Mengelola akses untuk: <span className="font-bold">{users.find((u: any) => u.id === selectedUserId)?.username}</span>
                </div>
                
                {['OWNER', 'ADMIN'].includes(users.find((u: any) => u.id === selectedUserId)?.role) ? (
                  <div className="p-4 bg-green-500/10 text-green-600 border border-green-500/20 rounded text-sm text-center">
                    Pengguna ini adalah Admin/Owner dan memiliki akses tak terbatas ke semua Organisasi.
                  </div>
                ) : (
                  <>
                    <form onSubmit={handleAssignOrg} className="flex gap-2">
                      <select value={selectedOrgToAssign} onChange={e => setSelectedOrgToAssign(e.target.value)} className="flex-1 p-2 text-sm bg-background border rounded" required>
                        <option value="">-- Pilih Organisasi --</option>
                        {organizations.map((o: any) => (
                          <option key={o.id} value={o.id}>{o.name}</option>
                        ))}
                      </select>
                      <button type="submit" className="px-3 py-1 bg-primary text-primary-foreground rounded text-sm font-medium">Beri Akses</button>
                    </form>

                    <div className="mt-4">
                      <h4 className="text-xs font-semibold text-muted-foreground uppercase mb-2">Organisasi yang Diizinkan:</h4>
                      <div className="space-y-2">
                        {assignments.map((a: any) => (
                          <div key={a.id} className="p-2 bg-background border rounded text-sm flex justify-between items-center">
                            <span>{a.organization.name}</span>
                            <button onClick={() => handleUnassignOrg(a.organizationId)} className="text-red-400 text-xs hover:underline">Cabut</button>
                          </div>
                        ))}
                        {assignments.length === 0 && (
                          <div className="text-xs text-muted-foreground">Belum ada organisasi yang ditugaskan. Pengguna ini tidak akan melihat klien apa pun.</div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'license' && (
        <div className="p-6 border rounded-lg bg-card max-w-2xl space-y-6">
          <div className="border-b pb-4">
            <h3 className="font-semibold text-lg mb-4">Status Lisensi Saat Ini</h3>
            {licenseStatus ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground w-32">Status:</span>
                  <span className={`px-3 py-1 rounded text-xs font-bold tracking-wide
                    ${licenseStatus.type === 'ENTERPRISE' ? 'bg-purple-500/10 text-purple-500 border border-purple-500/20' :
                      licenseStatus.type === 'PRO' ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20' :
                      'bg-gray-500/10 text-gray-500 border border-gray-500/20'}
                  `}>
                    {licenseStatus.type}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground w-32">Catatan Sistem:</span>
                  <span className="text-sm">{licenseStatus.reason}</span>
                </div>
                {['OWNER', 'ADMIN'].includes(licenseStatus.userRole) && (
                  <div className="mt-4 p-3 bg-purple-500/10 text-purple-500 border border-purple-500/20 rounded text-sm">
                    ✨ Karena Anda login sebagai <b>{licenseStatus.userRole}</b>, Anda secara otomatis mendapatkan hak istimewa tipe ENTERPRISE secara global dan melewati semua limitasi lisensi (*Auto-Bypass*).
                  </div>
                )}
              </div>
            ) : (
              <div className="text-sm text-muted-foreground">Memuat status...</div>
            )}
          </div>

          <div>
            <h3 className="font-semibold text-lg mb-2">Aktivasi Lisensi Baru</h3>
            <p className="text-sm text-muted-foreground mb-4">Masukkan kunci lisensi Anda (Misal: PRO-12345 atau ENT-99999). Akun FREE maksimal hanya dapat membuat 2 proyek/klien.</p>
            <form onSubmit={handleActivateLicense} className="flex gap-2">
              <input 
                type="text" 
                placeholder="PRO-XXXXX" 
                value={inputLicenseKey} 
                onChange={e => setInputLicenseKey(e.target.value)} 
                className="flex-1 p-2 rounded bg-background border text-sm" 
                required 
              />
              <button type="submit" className="px-6 py-2 bg-primary text-primary-foreground rounded font-medium text-sm">
                Aktivasi
              </button>
            </form>
          </div>
        </div>
      )}

      {activeTab === 'benchmark' && (
        <div className="p-6 border rounded-lg bg-card max-w-4xl">
          <div className="border-b pb-4">
            <h3 className="font-semibold text-lg mb-2">OWASP Benchmark Evaluator</h3>
            <p className="text-sm text-muted-foreground" role="status">
              Belum tersedia. BugHunter belum menjalankan dataset OWASP Benchmark yang nyata, sehingga skor True Positive, False Positive, dan False Negative belum dapat dilaporkan.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
