import React, { useEffect, useState } from 'react';
import { groupFindings, type FindingGroup } from '../lib/findingGrouping';

const getEvidenceUrls = (items: any[]) => Array.from(new Set(items.flatMap(item => {
  const matches = item.evidence?.matchAll(/^URL: (.+)$/gm);
  return matches ? Array.from(matches, (match: RegExpMatchArray) => match[1]) : [];
})));

export const Findings = () => {
  const [findings, setFindings] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [filterSeverity, setFilterSeverity] = useState('ALL');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [generating, setGenerating] = useState(false);
  const [retestingId, setRetestingId] = useState<string | null>(null);
  
  // AI State
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<{title: string, content: string} | null>(null);

  const loadData = async () => {
    try {
      const fData = await window.electronAPI.getAllFindings();
      setFindings(fData);

      const pData = await window.electronAPI.getProjects();
      setProjects(pData);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleGenerateReport = async () => {
    if (!selectedProjectId) {
      alert('Please select a project to generate a report.');
      return;
    }
    setGenerating(true);
    try {
      const res = await window.electronAPI.generateReport(selectedProjectId);
      if (res.success) {
        alert('Laporan berhasil disimpan ke: ' + res.filePath);
      } else if (res.reason !== 'canceled') {
        alert('Gagal membuat laporan: ' + res.reason);
      }
    } catch (e: any) {
      alert('Error: ' + e.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleRetest = async (group: FindingGroup<any>) => {
    const records = group.findings;
    const results = new Map<string, string>();
    const problems = new Set<string>();
    setRetestingId(group.key);
    try {
      for (const finding of records) {
        const res = await window.electronAPI.retestFinding(finding.id);
        if (res.success && res.status) results.set(finding.id, res.status);
        else problems.add(res.reason || 'Uji ulang gagal.');
      }
    } catch (e: any) {
      problems.add(e.message);
    } finally {
      setFindings(current => current.map(f => results.has(f.id) ? { ...f, status: results.get(f.id) } : f));
      setRetestingId(null);
      const present = [...results.values()].filter(s => s === 'STILL_PRESENT').length;
      alert([
        results.size ? `Diuji ulang: ${present} masih ada, ${results.size - present} sudah diperbaiki.` : '',
        ...problems
      ].filter(Boolean).join('\n'));
    }
  };

  const handleAiAnalysis = async (finding: any) => {
    setAnalyzingId(finding.id);
    try {
      const res = await window.electronAPI.analyzeFinding(finding.id);
      if (res.success && res.analysis) {
        setAiAnalysisResult({
          title: finding.title,
          content: res.analysis
        });
      } else {
        alert('Gagal menganalisis: ' + res.reason);
      }
    } catch (e: any) {
      alert('Error: ' + e.message);
    } finally {
      setAnalyzingId(null);
    }
  };

  const filteredFindings = findings.filter(f => {
    if (filterSeverity !== 'ALL' && f.severity !== filterSeverity) return false;
    return true;
  });
  const findingGroups = groupFindings(filteredFindings);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center border-b pb-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Temuan & Laporan</h2>
          <p className="text-muted-foreground mt-1">Tinjau kerentanan yang ditemukan dan buat laporan offline (Reporting Engine).</p>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-6">
          <div className="p-4 border rounded-xl bg-card">
            <div>
              <h3 className="font-semibold mb-1">Ekspor Laporan</h3>
              <p className="text-xs text-muted-foreground mb-4">Buat laporan Markdown (.md) yang berisi seluruh aset dan kerentanan proyek untuk diserahkan ke Bug Bounty.</p>
            </div>
            <div className="space-y-3">
              <select
                className="w-full p-2 bg-background border rounded text-sm"
                value={selectedProjectId}
                onChange={e => setSelectedProjectId(e.target.value)}
              >
                <option value="">-- Pilih Proyek --</option>
                {projects.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <button 
                onClick={handleGenerateReport}
                disabled={generating || !selectedProjectId}
                className="w-full py-2 bg-primary text-primary-foreground font-medium rounded text-sm hover:bg-primary/90 disabled:opacity-50"
              >
                {generating ? 'Membuat Laporan...' : 'Unduh Laporan Markdown'}
              </button>
            </div>
          </div>

          <div className="p-4 border rounded-xl bg-card">
            <h3 className="font-semibold mb-4">Filter Temuan</h3>
            <div className="space-y-3">
              <label className="text-sm font-medium">Tingkat Keparahan</label>
              <select
                className="w-full p-2 bg-background border rounded text-sm"
                value={filterSeverity}
                onChange={e => setFilterSeverity(e.target.value)}
              >
                <option value="ALL">Semua Keparahan</option>
                <option value="CRITICAL">KRITIS (CRITICAL)</option>
                <option value="HIGH">TINGGI (HIGH)</option>
                <option value="MEDIUM">MENENGAH (MEDIUM)</option>
                <option value="LOW">RENDAH (LOW)</option>
                <option value="INFORMATIONAL">INFORMASIONAL</option>
              </select>
            </div>
          </div>
        </div>

        <div className="md:col-span-2 space-y-4">
          <h3 className="font-semibold text-lg flex items-center gap-2">
            Isu Unik yang Ditemukan
            <span className="text-xs bg-secondary px-2 py-1 rounded-full">{findingGroups.length}</span>
          </h3>
          <p className="text-xs text-muted-foreground">
            Jumlah menunjukkan kelompok per target, bukan banyaknya endpoint; bukti endpoint tersedia di detail.
          </p>

          <div className="space-y-4 max-h-[700px] overflow-y-auto pr-2">
            {findingGroups.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground border border-dashed rounded-xl">
                Tidak ada temuan yang cocok dengan filter saat ini.
              </div>
            ) : (
              findingGroups.map(group => {
                const f = group.findings[0];
                const evidenceUrls = getEvidenceUrls(group.findings);
                const groupedEvidence = Array.from(new Set(
                  group.findings.map(finding => finding.evidence).filter(Boolean)
                )).join('\n---\n');
                const hasMultipleEvidence = group.findings.length > 1 || evidenceUrls.length > 1;

                return (
                <div key={group.key} className="p-4 border rounded-xl bg-card shadow-sm hover:border-primary/40 transition-colors">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h4 className="font-bold text-base text-primary">{f.title}</h4>
                      <p className="text-xs text-muted-foreground mt-1 font-mono">
                        Target: {f.scan?.target?.url || 'Unknown'} | Project: {f.scan?.target?.asset?.project?.name || 'Unknown'}
                      </p>
                      {group.findings.length > 1 && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Digabung dari {group.findings.length} temuan tersimpan dengan jenis yang sama.
                        </p>
                      )}
                      {evidenceUrls.length > 1 && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Terdeteksi pada {evidenceUrls.length} endpoint.
                        </p>
                      )}
                    </div>
                    <span className={`text-xs px-2 py-1 rounded border font-semibold tracking-wide
                      ${f.severity === 'CRITICAL' || f.severity === 'HIGH' ? 'bg-red-500/10 text-red-500 border-red-500/20' : 
                        f.severity === 'MEDIUM' ? 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20' : 
                        f.severity === 'LOW' ? 'bg-blue-500/10 text-blue-500 border-blue-500/20' : 
                        'bg-secondary text-foreground'
                      }
                    `}>
                      {f.severity}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-3 leading-relaxed">
                    {f.description}
                  </p>
                  {groupedEvidence && (
                    hasMultipleEvidence ? (
                      <details className="mt-4 text-xs">
                        <summary className="cursor-pointer text-primary">Lihat bukti lengkap</summary>
                        <div className="mt-2 p-3 bg-background border rounded-lg font-mono overflow-x-auto text-muted-foreground">
                          <pre>{groupedEvidence}</pre>
                        </div>
                      </details>
                    ) : (
                      <div className="mt-4 p-3 bg-background border rounded-lg font-mono text-xs overflow-x-auto text-muted-foreground">
                        <pre>{groupedEvidence}</pre>
                      </div>
                    )
                  )}
                  {evidenceUrls.length > 1 && (
                    <details className="mt-3 text-xs">
                      <summary className="cursor-pointer text-primary">
                        Lihat {evidenceUrls.length} endpoint terdampak
                      </summary>
                      <ul className="mt-2 space-y-1 pl-4 list-disc font-mono break-all">
                        {evidenceUrls.map(url => <li key={url}>{url}</li>)}
                      </ul>
                    </details>
                  )}
                  <div className="mt-4 pt-4 border-t flex justify-between items-center">
                    <div className="text-xs">
                      Status: <span className={`font-semibold px-2 py-0.5 rounded ${f.status === 'FIXED' || f.status === 'RESOLVED' ? 'bg-green-500/10 text-green-500' : 'bg-orange-500/10 text-orange-500'}`}>{f.status}</span>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleRetest(group)}
                        disabled={retestingId === group.key}
                        className="px-3 py-1 bg-secondary hover:bg-secondary/80 text-foreground rounded text-xs font-medium disabled:opacity-50 flex items-center gap-1"
                      >
                        {retestingId === group.key ? 'Memproses...' : `🔄 Retest ${group.findings.length > 1 ? `(${group.findings.length})` : ''}`}
                      </button>
                      
                      <button
                        onClick={() => handleAiAnalysis(f)}
                        disabled={analyzingId === f.id}
                        title={group.findings.length > 1 ? 'Analisis memakai bukti dari satu endpoint pertama.' : undefined}
                        className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-medium disabled:opacity-50 flex items-center gap-1 shadow-sm"
                      >
                          {analyzingId === f.id ? 'Menganalisis...' : '✨ AI Analysis'}
                      </button>
                    </div>
                  </div>
                  
                  <div className="mt-4 text-[10px] text-muted-foreground/60 text-right uppercase tracking-wider font-mono">
                    Ditemukan pada: {new Date(f.createdAt).toLocaleString()}
                  </div>
                </div>
                );
              })
            )}
          </div>
        </div>
      </div>
      
      {aiAnalysisResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card w-full max-w-3xl max-h-[80vh] rounded-lg shadow-xl flex flex-col overflow-hidden border border-border">
            <div className="p-4 border-b bg-secondary/30 flex justify-between items-center">
              <h3 className="font-bold flex items-center gap-2">
                <span className="text-blue-500">✨ AI Security Analyst</span>
                <span className="text-muted-foreground text-sm font-normal truncate max-w-sm"> - {aiAnalysisResult.title}</span>
              </h3>
              <button onClick={() => setAiAnalysisResult(null)} className="text-muted-foreground hover:text-foreground">
                Tutup
              </button>
            </div>
            <div className="p-6 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed font-mono">
              {aiAnalysisResult.content}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
