import React, { useEffect, useState } from 'react';

const CoverageSummary = ({ summary }: { summary: any }) => {
  const c = summary.coverage;
  return (
    <div className="text-xs text-muted-foreground space-y-1">
      <p>
        {summary.active ? 'Scan aktif' : 'Scan pasif (tidak menguji kerentanan secara aktif)'} · {summary.endpoints} endpoint
        {summary.authenticated && ' · dengan login'}{summary.renderJs && ' · dengan JavaScript'}
        {c && ` · ${c.parameters} parameter · ${c.requests} permintaan uji`}
      </p>
      {c?.limitReached && <p className="text-yellow-500">Batas permintaan tercapai; sebagian pengujian tidak dijalankan.</p>}
      {c?.blocked > 0 && <p className="text-yellow-500">{c.blocked} permintaan ditolak target (403/406/429); hasil mungkin tidak lengkap.</p>}
      {c && (
        <details>
          <summary className="cursor-pointer text-primary">Yang diuji dan dilewati ({c.skippedTotal} dilewati)</summary>
          <ul className="mt-1 pl-4 list-disc">
            {c.checks.map((check: any) => (
              <li key={check.name}>{check.name}: {check.runs} pengujian{check.errors > 0 && `, ${check.errors} gagal`}</li>
            ))}
          </ul>
          <ul className="mt-2 pl-4 list-disc font-mono break-all">
            {c.skipped.map((s: any, i: number) => <li key={i}>{s.method} {s.url}: {s.reason}</li>)}
          </ul>
        </details>
      )}
    </div>
  );
};

export const Scanner = () => {
  const [organizations, setOrganizations] = useState<any[]>([]);
  
  const [selectedOrgId, setSelectedOrgId] = useState('');
  const [selectedProjId, setSelectedProjId] = useState('');
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [selectedTargetId, setSelectedTargetId] = useState('');
  
  const [newAssetName, setNewAssetName] = useState('');
  const [newTargetUrl, setNewTargetUrl] = useState('');
  
  const [scans, setScans] = useState<any[]>([]);
  const [endpoints, setEndpoints] = useState<any[]>([]);
  const [technologies, setTechnologies] = useState<any[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [active, setActive] = useState(false);
  const [includePost, setIncludePost] = useState(false);
  const [renderJs, setRenderJs] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [secondLoggedIn, setSecondLoggedIn] = useState(false);
  const [subTab, setSubTab] = useState<'scans' | 'endpoints' | 'tech'>('scans');

  const loadOrganizations = async () => {
    const data = await window.electronAPI.getOrganizations();
    setOrganizations(data);
  };

  const loadTargetData = async (targetId: string) => {
    const scansData = await window.electronAPI.getScanResults(targetId);
    setScans(scansData);
    const endpointsData = await window.electronAPI.getTargetEndpoints(targetId);
    setEndpoints(endpointsData);
    const techData = await window.electronAPI.getTargetTechnologies(targetId);
    setTechnologies(techData);
  };

  useEffect(() => {
    loadOrganizations();
  }, []);

  useEffect(() => {
    if (selectedTargetId) {
      loadTargetData(selectedTargetId);
      window.electronAPI.getTargetSession(selectedTargetId).then(s => { setLoggedIn(s.authenticated); setSecondLoggedIn(s.second); });
    }
  }, [selectedTargetId]);

  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAssetName || !selectedProjId) return;
    await window.electronAPI.createAsset({ projectId: selectedProjId, name: newAssetName });
    setNewAssetName('');
    loadOrganizations();
  };

  const handleDeleteAsset = async (assetId: string) => {
    if(confirm('Hapus aset ini dan semua target di dalamnya?')) {
      await window.electronAPI.deleteAsset(assetId);
      if(selectedAssetId === assetId) setSelectedAssetId('');
      loadOrganizations();
    }
  }

  const handleCreateTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTargetUrl || !selectedAssetId) return;
    await window.electronAPI.createTarget({ assetId: selectedAssetId, url: newTargetUrl });
    setNewTargetUrl('');
    loadOrganizations();
  };

  const handleDeleteTarget = async (targetId: string) => {
    if(confirm('Hapus target ini?')) {
      await window.electronAPI.deleteTarget(targetId);
      if (selectedTargetId === targetId) setSelectedTargetId('');
      loadOrganizations();
    }
  }

  const handleStartScan = async () => {
    if (!selectedTargetId) return;
    if (active && !confirm(
      'Scan aktif mengirim muatan uji ke target.\n\nSaya pemilik target ini atau punya izin tertulis untuk mengujinya.' +
      (includePost ? '\n\nPengujian POST/PUT/PATCH dapat membuat atau mengubah data. Gunakan lingkungan uji.' : '')
    )) return;
    setIsScanning(true);
    try {
      await window.electronAPI.startScan(selectedTargetId, { active, authorized: active, includePost: active && includePost, renderJs });
      await loadTargetData(selectedTargetId);
      setSubTab('scans');
    } catch (e: any) {
      alert('Scan failed: ' + e.message);
    } finally {
      setIsScanning(false);
    }
  };

  const handleLogin = async () => {
    setLoggingIn(true);
    try {
      if (loggedIn) {
        await window.electronAPI.logoutTarget(selectedTargetId);
        setLoggedIn(false);
        setSecondLoggedIn(false);
      } else {
        const { authenticated } = await window.electronAPI.loginTarget(selectedTargetId);
        setLoggedIn(authenticated);
        if (!authenticated) alert('Tidak ada cookie atau token yang tersimpan. Pastikan login berhasil sebelum menutup jendela.');
      }
    } catch (e: any) {
      alert('Login gagal: ' + e.message);
    } finally {
      setLoggingIn(false);
    }
  };

  const handleSecondLogin = async () => {
    setLoggingIn(true);
    try {
      const { authenticated } = await window.electronAPI.loginTarget(selectedTargetId, 2);
      setSecondLoggedIn(authenticated);
      if (!authenticated) alert('Login akun kedua belum berhasil.');
    } catch (e: any) {
      alert('Login gagal: ' + e.message);
    } finally {
      setLoggingIn(false);
    }
  };

  const handleDeleteScan = async (scanId: string) => {
    if (confirm('Hapus scan ini?')) {
      await window.electronAPI.deleteScan(scanId);
      if (selectedTargetId) loadTargetData(selectedTargetId);
    }
  };

  const selectedOrg = organizations.find(o => o.id === selectedOrgId);
  const selectedProj = selectedOrg?.projects?.find((p:any) => p.id === selectedProjId);
  const selectedAsset = selectedProj?.assets?.find((a:any) => a.id === selectedAssetId);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Pemindai & Penemuan Aset</h2>
          <p className="text-xs text-muted-foreground mt-1">Hierarki: Organisasi &gt; Proyek &gt; Aset &gt; Target URL</p>
          <p className="text-xs text-muted-foreground mt-1">Scan dibatasi scope (kedalaman 3, maksimal 200 URL). Scan aktif hanya untuk target yang boleh Anda uji; tidak semua jenis kerentanan dapat dideteksi otomatis.</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-4">
        {/* Navigation Sidebar */}
        <div className="col-span-1 space-y-4">
          <div className="p-4 border rounded-lg bg-card">
            <h3 className="font-semibold mb-2">1. Pilih Organisasi</h3>
            <select value={selectedOrgId} onChange={e => { setSelectedOrgId(e.target.value); setSelectedProjId(''); setSelectedAssetId(''); setSelectedTargetId(''); }} className="w-full p-2 rounded bg-background border text-sm">
              <option value="">-- Pilih Organisasi --</option>
              {organizations.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </div>

          {selectedOrgId && (
            <div className="p-4 border rounded-lg bg-card">
              <h3 className="font-semibold mb-2">2. Pilih Proyek</h3>
              <select value={selectedProjId} onChange={e => { setSelectedProjId(e.target.value); setSelectedAssetId(''); setSelectedTargetId(''); }} className="w-full p-2 rounded bg-background border text-sm">
                <option value="">-- Pilih Proyek --</option>
                {selectedOrg?.projects?.map((p:any) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          )}

          {selectedProjId && (
            <div className="p-4 border rounded-lg bg-card">
              <h3 className="font-semibold mb-2">3. Pilih Aset</h3>
              <select value={selectedAssetId} onChange={e => { setSelectedAssetId(e.target.value); setSelectedTargetId(''); }} className="w-full p-2 mb-2 rounded bg-background border text-sm">
                <option value="">-- Pilih Aset --</option>
                {selectedProj?.assets?.map((a:any) => <option key={a.id} value={a.id}>{a.name} ({a.type})</option>)}
              </select>
              
              <div className="mt-4 border-t pt-4">
                <h4 className="text-xs font-semibold mb-2">Atau Buat Aset Baru</h4>
                <form onSubmit={handleCreateAsset} className="flex gap-2">
                  <input type="text" placeholder="Nama Aset" value={newAssetName} onChange={e => setNewAssetName(e.target.value)} className="flex-1 p-2 rounded bg-background border text-sm" required />
                  <button type="submit" className="px-3 py-1 bg-primary text-primary-foreground rounded text-sm">+</button>
                </form>
              </div>
            </div>
          )}

          {selectedAssetId && (
            <div className="p-4 border rounded-lg bg-card">
              <h3 className="font-semibold mb-2">4. Pilih Target</h3>
              <select value={selectedTargetId} onChange={e => setSelectedTargetId(e.target.value)} className="w-full p-2 mb-2 rounded bg-background border text-sm">
                <option value="">-- Pilih Target URL --</option>
                {selectedAsset?.targets?.map((t:any) => <option key={t.id} value={t.id}>{t.url}</option>)}
              </select>
              
              <div className="mt-4 border-t pt-4">
                <h4 className="text-xs font-semibold mb-2">Atau Tambah URL Baru</h4>
                <form onSubmit={handleCreateTarget} className="flex gap-2">
                  <input type="url" placeholder="https://..." value={newTargetUrl} onChange={e => setNewTargetUrl(e.target.value)} className="flex-1 p-2 rounded bg-background border text-sm" required />
                  <button type="submit" className="px-3 py-1 bg-primary text-primary-foreground rounded text-sm">+</button>
                </form>
              </div>
            </div>
          )}
        </div>

        {/* Results Area */}
        <div className="col-span-3 space-y-4">
          {!selectedTargetId ? (
            <div className="p-8 text-sm text-muted-foreground text-center mt-10 border rounded-lg border-dashed">
              Ikuti langkah 1-4 di samping untuk memilih target yang akan dipindai.
            </div>
          ) : (
            <div className="p-4 border rounded-lg bg-card min-h-[600px]">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-xl font-bold">{selectedAsset?.targets?.find((t:any)=>t.id===selectedTargetId)?.url}</h3>
                  <div className="flex items-center gap-4 mt-1">
                    <p className="text-sm text-muted-foreground">Aset: {selectedAsset?.name}</p>
                    {selectedAsset?.riskScore !== undefined && (
                      <span className={`px-2 py-0.5 text-xs rounded border font-semibold ${selectedAsset.riskScore > 50 ? 'bg-red-500/10 text-red-500 border-red-500/20' : selectedAsset.riskScore > 0 ? 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20' : 'bg-green-500/10 text-green-500 border-green-500/20'}`}>
                        Skor Risiko: {selectedAsset.riskScore}/100
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => handleDeleteTarget(selectedTargetId)} disabled={isScanning} className="px-4 py-2 bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 rounded font-medium text-sm disabled:opacity-50">
                    Hapus Target
                  </button>
                  <button onClick={handleLogin} disabled={isScanning || loggingIn} className="px-4 py-2 bg-secondary text-secondary-foreground border border-border rounded font-medium text-sm disabled:opacity-50">
                    {loggingIn ? 'Menunggu...' : loggedIn ? 'Hapus Sesi Login' : 'Login ke Target'}
                  </button>
                  {loggedIn && !secondLoggedIn && (
                    <button onClick={handleSecondLogin} disabled={isScanning || loggingIn} className="px-4 py-2 bg-secondary text-secondary-foreground border border-border rounded font-medium text-sm disabled:opacity-50">
                      Login Akun Kedua
                    </button>
                  )}
                  {isScanning && (
                    <button onClick={() => window.electronAPI.stopScan(selectedTargetId)} className="px-4 py-2 bg-red-600 text-white rounded font-medium text-sm">
                      Hentikan
                    </button>
                  )}
                  <button onClick={handleStartScan} disabled={isScanning || loggingIn} className="px-4 py-2 bg-primary text-primary-foreground rounded font-medium text-sm disabled:opacity-50">
                    {isScanning ? 'Memindai...' : 'Mulai Scan Baru'}
                  </button>
                </div>
              </div>

              <fieldset disabled={isScanning} className="flex flex-wrap gap-4 items-center mb-4 text-sm">
                <label className="flex items-center gap-2">
                  <input type="radio" name="scanType" checked={!active} onChange={() => setActive(false)} /> Pasif
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" name="scanType" checked={active} onChange={() => setActive(true)} /> Aktif (uji kerentanan)
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={renderJs} onChange={e => setRenderJs(e.target.checked)} /> Jalankan JavaScript (React/Vue)
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={active && includePost} disabled={!active} onChange={e => setIncludePost(e.target.checked)} /> Uji POST/PUT/PATCH (bisa mengubah data)
                </label>
                {loggedIn && <span className="text-xs text-green-500">Sesi login aktif{secondLoggedIn && ' (2 akun: hak akses ikut diuji)'}, hilang saat aplikasi ditutup</span>}
              </fieldset>

              <div className="flex border-b mb-4">
                <button onClick={() => setSubTab('scans')} className={`px-4 py-2 text-sm font-medium border-b-2 ${subTab === 'scans' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'}`}>
                  Riwayat Scan ({scans.length})
                </button>
                <button onClick={() => setSubTab('endpoints')} className={`px-4 py-2 text-sm font-medium border-b-2 ${subTab === 'endpoints' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'}`}>
                  Endpoints ({endpoints.length})
                </button>
                <button onClick={() => setSubTab('tech')} className={`px-4 py-2 text-sm font-medium border-b-2 ${subTab === 'tech' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'}`}>
                  Teknologi ({technologies.length})
                </button>
              </div>

              {subTab === 'scans' && (
                <div className="space-y-4 max-h-[600px] overflow-y-auto">
                  {scans.map(scan => (
                    <div key={scan.id} className="border rounded-md p-4 bg-background space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">Scan Date: {new Date(scan.createdAt).toLocaleString()}</span>
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-1 text-xs rounded border ${scan.status === 'COMPLETED' ? 'bg-green-500/20 border-green-500/30 text-green-400' : 'bg-red-500/20 border-red-500/30 text-red-400'}`}>
                            {scan.status}
                          </span>
                          <button onClick={() => handleDeleteScan(scan.id)} className="text-red-500 hover:bg-red-500/10 px-2 py-1 rounded text-xs border border-transparent hover:border-red-500/20">Hapus</button>
                        </div>
                      </div>
                      
                      {scan.summary && <CoverageSummary summary={JSON.parse(scan.summary)} />}

                      {scan.findings && scan.findings.length > 0 ? (
                        <div className="mt-4 space-y-2">
                          <h4 className="text-xs font-semibold text-muted-foreground uppercase">Temuan ({scan.findings.length})</h4>
                          {scan.findings.map((f: any) => (
                            <div key={f.id} className="p-3 border rounded text-sm space-y-1">
                              <div className="flex justify-between">
                                <strong className="text-red-400">{f.title}</strong>
                                <span className="text-xs px-2 py-0.5 bg-secondary rounded">{f.severity}</span>
                              </div>
                              <p className="text-muted-foreground">{f.description}</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-sm text-muted-foreground">Tidak ada temuan.</div>
                      )}
                    </div>
                  ))}
                  {scans.length === 0 && <div className="text-sm text-muted-foreground">Belum ada pemindaian.</div>}
                </div>
              )}

              {subTab === 'endpoints' && (
                <div className="space-y-2 max-h-[600px] overflow-y-auto">
                  <div className="flex justify-between items-center mb-4">
                    <div className="text-sm text-muted-foreground">Endpoints yang Ditemukan</div>
                    <label className="cursor-pointer px-3 py-1.5 bg-secondary text-secondary-foreground hover:bg-secondary/80 rounded text-xs font-medium border border-border">
                      Import OpenAPI (JSON)
                      <input 
                        type="file" 
                        accept=".json" 
                        className="hidden" 
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file || !selectedTargetId) return;
                          const reader = new FileReader();
                          reader.onload = async (event) => {
                            const text = event.target?.result as string;
                            try {
                              const res = await window.electronAPI.importOpenApi(selectedTargetId, text);
                              if (res.success) {
                                alert(`Berhasil mengimpor ${res.count} endpoint.`);
                                loadTargetData(selectedTargetId);
                              } else {
                                alert('Gagal mengimpor: ' + res.reason);
                              }
                            } catch (err: any) {
                              alert('Error: ' + err.message);
                            }
                          };
                          reader.readAsText(file);
                          e.target.value = ''; // Reset input
                        }}
                      />
                    </label>
                  </div>
                  
                  {endpoints.map(ep => (
                    <div key={ep.id} className="p-3 border rounded text-sm bg-background flex justify-between items-center">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs px-2 py-1 bg-secondary rounded">{ep.method}</span>
                        <span className="font-mono truncate max-w-[300px]" title={ep.url}>{ep.url}</span>
                        {ep.params && <span className="text-xs text-muted-foreground">{JSON.parse(ep.params).params.map((p: any) => p.name).join(', ')}</span>}
                      </div>
                      <span className="text-xs text-muted-foreground">{ep.source}</span>
                    </div>
                  ))}
                  {endpoints.length === 0 && <div className="text-sm text-muted-foreground">Belum ada endpoints.</div>}
                </div>
              )}

              {subTab === 'tech' && (
                <div className="grid gap-4 grid-cols-2 max-h-[600px] overflow-y-auto">
                  {technologies.map(tech => (
                    <div key={tech.id} className="p-4 border rounded bg-background space-y-2">
                      <div className="flex justify-between items-center">
                        <strong className="text-lg">{tech.name}</strong>
                        <span className={`text-xs px-2 py-1 rounded ${tech.confidence === 'HIGH' ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}`}>{tech.confidence}</span>
                      </div>
                    </div>
                  ))}
                  {technologies.length === 0 && <div className="text-sm text-muted-foreground col-span-2">Belum ada teknologi terdeteksi.</div>}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
