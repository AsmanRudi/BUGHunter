import React, { useEffect, useState } from 'react';

export const Projects = () => {
  const [organizations, setOrganizations] = useState<any[]>([]);
  const [newOrgName, setNewOrgName] = useState('');
  const [activeOrg, setActiveOrg] = useState<any>(null);
  
  const [newProjectName, setNewProjectName] = useState('');
  const [activeProject, setActiveProject] = useState<any>(null);
  
  const [newScopePattern, setNewScopePattern] = useState('');
  const [newScopeType, setNewScopeType] = useState('IN_SCOPE');
  const [updatingMode, setUpdatingMode] = useState(false);

  const loadData = async () => {
    const data = await window.electronAPI.getOrganizations();
    setOrganizations(data);
    
    if (activeOrg) {
      const updatedOrg = data.find((o: any) => o.id === activeOrg.id);
      setActiveOrg(updatedOrg);
      if (activeProject && updatedOrg) {
        const updatedProj = updatedOrg.projects.find((p: any) => p.id === activeProject.id);
        setActiveProject(updatedProj);
      }
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrgName) return;
    await window.electronAPI.createOrganization({ name: newOrgName });
    setNewOrgName('');
    loadData();
  };

  const handleDeleteOrg = async (orgId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Hapus organisasi ini beserta semua proyek dan datanya?')) {
      await window.electronAPI.deleteOrganization(orgId);
      if (activeOrg?.id === orgId) setActiveOrg(null);
      loadData();
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName || !activeOrg) return;

    const limitCheck = await window.electronAPI.checkProjectLimit();
    if (!limitCheck.success || !limitCheck.allowed) {
      alert('Batas Lisensi Tercapai: Akun FREE maksimal hanya dapat membuat 2 proyek/klien. Silakan masuk sebagai ADMIN/OWNER atau tingkatkan (upgrade) lisensi Anda di Pengaturan.');
      return;
    }

    await window.electronAPI.createProject({ organizationId: activeOrg.id, name: newProjectName });
    setNewProjectName('');
    loadData();
  };

  const handleDeleteProject = async (projectId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Hapus proyek ini?')) {
      await window.electronAPI.deleteProject(projectId);
      if (activeProject?.id === projectId) setActiveProject(null);
      loadData();
    }
  };

  const handleAddScopeRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newScopePattern || !activeProject?.scope?.id) return;
    await window.electronAPI.addScopeRule({
      scopeId: activeProject.scope.id,
      type: newScopeType,
      pattern: newScopePattern
    });
    setNewScopePattern('');
    loadData();
  };

  const handleChangeMode = async (mode: string) => {
    if (!activeProject || updatingMode) return;
    setUpdatingMode(true);
    await window.electronAPI.updateProjectMode({ projectId: activeProject.id, scanMode: mode });
    await loadData();
    setUpdatingMode(false);
  };

  const handleDeleteRule = async (ruleId: string) => {
    await window.electronAPI.deleteScopeRule(ruleId);
    loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold tracking-tight">Klien & Proyek (Scope)</h2>
      </div>

      {!activeOrg ? (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="p-4 border rounded-lg bg-card">
            <h3 className="font-semibold mb-4">Buat Organisasi (Klien) Baru</h3>
            <form onSubmit={handleCreateOrg} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Nama Organisasi</label>
                <input type="text" value={newOrgName} onChange={e => setNewOrgName(e.target.value)} className="w-full p-2 rounded bg-background border" required />
              </div>
              <button type="submit" className="px-4 py-2 bg-primary text-primary-foreground rounded text-sm font-medium">Buat Organisasi</button>
            </form>
          </div>

          <div className="space-y-4">
            {organizations.map(o => (
              <div key={o.id} className="p-4 border rounded-lg bg-card hover:bg-secondary/20 cursor-pointer flex justify-between" onClick={() => setActiveOrg(o)}>
                <div>
                  <h3 className="font-semibold text-lg">{o.name}</h3>
                  <div className="mt-2 text-xs text-muted-foreground">{o.projects?.length || 0} Proyek</div>
                </div>
                <button onClick={(e) => handleDeleteOrg(o.id, e)} className="px-3 py-1 bg-red-500/10 text-red-500 border border-red-500/20 rounded text-xs hover:bg-red-500/20">Hapus</button>
              </div>
            ))}
            {organizations.length === 0 && <div className="p-8 text-center text-muted-foreground border rounded border-dashed">Belum ada Organisasi Klien.</div>}
          </div>
        </div>
      ) : !activeProject ? (
        <div className="space-y-6">
          <button onClick={() => setActiveOrg(null)} className="text-sm text-muted-foreground hover:text-foreground">&larr; Kembali ke Organisasi</button>
          
          <div className="p-6 border rounded-lg bg-card">
            <h3 className="text-2xl font-bold mb-6">Organisasi: {activeOrg.name}</h3>
            
            <div className="grid gap-6 md:grid-cols-2">
              <div className="p-4 border rounded-lg bg-background">
                <h4 className="font-semibold mb-4">Buat Proyek Pengujian</h4>
                <form onSubmit={handleCreateProject} className="space-y-4">
                  <input type="text" value={newProjectName} onChange={e => setNewProjectName(e.target.value)} placeholder="Nama Proyek (Misal: Pentest Q3)" className="w-full p-2 rounded bg-card border text-sm" required />
                  <button type="submit" className="px-4 py-2 bg-primary text-primary-foreground rounded text-sm">Buat Proyek</button>
                </form>
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold mb-2">Daftar Proyek</h4>
                {activeOrg.projects?.map((p: any) => (
                  <div key={p.id} className="p-3 border rounded bg-background hover:bg-secondary/20 cursor-pointer flex justify-between items-center" onClick={() => setActiveProject(p)}>
                    <span className="font-medium">{p.name}</span>
                    <button onClick={(e) => handleDeleteProject(p.id, e)} className="text-red-500 text-xs hover:underline">Hapus</button>
                  </div>
                ))}
                {(!activeOrg.projects || activeOrg.projects.length === 0) && <div className="text-sm text-muted-foreground">Belum ada proyek.</div>}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <button onClick={() => setActiveProject(null)} className="text-sm text-muted-foreground hover:text-foreground">&larr; Kembali ke Proyek</button>
          
          <div className="p-6 border rounded-lg bg-card">
            <h3 className="text-2xl font-bold mb-2">Proyek: {activeProject.name}</h3>
            <p className="text-muted-foreground mb-6">Konfigurasi Batas Keamanan (Scope)</p>
            
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-4">
                <h4 className="font-semibold text-lg border-b pb-2">Mode Pemindaian</h4>
                <div className="space-y-3">
                  <label className="flex items-start gap-3 p-3 border rounded-lg cursor-pointer hover:bg-secondary/10">
                    <input type="radio" name="scanMode" className="mt-1" checked={activeProject.scanMode === 'FULL_TARGET'} onChange={() => handleChangeMode('FULL_TARGET')} disabled={updatingMode} />
                    <div><div className="font-semibold">Full Target Scan</div><div className="text-xs text-muted-foreground">Otomatis melindungi root origin Same-Origin.</div></div>
                  </label>
                  <label className="flex items-start gap-3 p-3 border rounded-lg cursor-pointer hover:bg-secondary/10">
                    <input type="radio" name="scanMode" className="mt-1" checked={activeProject.scanMode === 'STRICT_SCOPE'} onChange={() => handleChangeMode('STRICT_SCOPE')} disabled={updatingMode} />
                    <div><div className="font-semibold">Strict Scope</div><div className="text-xs text-muted-foreground">Gunakan aturan whitelist/blacklist manual.</div></div>
                  </label>
                </div>
              </div>

              {activeProject.scanMode === 'STRICT_SCOPE' && (
                <div className="space-y-4">
                  <h4 className="font-semibold text-lg border-b pb-2">Aturan Ruang Lingkup</h4>
                  <form onSubmit={handleAddScopeRule} className="flex gap-2">
                    <select value={newScopeType} onChange={e => setNewScopeType(e.target.value)} className="p-2 rounded bg-background border text-sm">
                      <option value="IN_SCOPE">IN SCOPE</option>
                      <option value="OUT_OF_SCOPE">OUT OF SCOPE</option>
                    </select>
                    <input type="text" placeholder="*.contoh.com" value={newScopePattern} onChange={e => setNewScopePattern(e.target.value)} className="flex-1 p-2 rounded bg-background border text-sm" required />
                    <button type="submit" className="px-4 py-2 bg-primary text-primary-foreground rounded text-sm">Tambah</button>
                  </form>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {activeProject.scope?.rules?.map((rule: any) => (
                      <div key={rule.id} className="flex justify-between items-center p-2 rounded border bg-background">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded text-xs font-mono ${rule.type === 'IN_SCOPE' ? 'bg-blue-500/20 text-blue-400' : 'bg-red-500/20 text-red-400'}`}>{rule.type}</span>
                          <span className="font-mono text-sm">{rule.pattern}</span>
                        </div>
                        <button onClick={() => handleDeleteRule(rule.id)} className="text-red-400 text-sm">Hapus</button>
                      </div>
                    ))}
                    {(!activeProject.scope?.rules || activeProject.scope.rules.length === 0) && (
                        <div className="text-sm text-muted-foreground p-4 text-center border-dashed border rounded">
                          Belum ada aturan ruang lingkup. Scanner akan memblokir semua permintaan jaringan secara otomatis.
                        </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
