import React, { useEffect, useState } from 'react';

export const Dashboard = () => {
  const [metrics, setMetrics] = useState<any>(null);

  const loadMetrics = async () => {
    try {
      const data = await window.electronAPI.getDashboardMetrics();
      setMetrics(data);
    } catch (e) {
      console.error('Failed to load metrics:', e);
    }
  };

  useEffect(() => {
    loadMetrics();
    const interval = setInterval(loadMetrics, 10000); // Refresh every 10s
    return () => clearInterval(interval);
  }, []);

  if (!metrics) {
    return <div className="p-8 text-center text-muted-foreground animate-pulse">Memuat ringkasan...</div>;
  }

  // Calculate total findings
  const totalFindings = metrics.findingsBySeverity.reduce((acc: number, curr: any) => acc + curr._count.severity, 0);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-center border-b pb-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-primary to-blue-500 bg-clip-text text-transparent">Ringkasan Sistem</h2>
          <p className="text-muted-foreground mt-1">Pantau metrik keseluruhan, statistik temuan kerentanan, dan riwayat pemindaian terbaru Anda di sini.</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="p-6 border rounded-xl bg-card hover:border-primary/50 transition-colors shadow-sm">
          <div className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Total Proyek</div>
          <div className="text-4xl font-bold mt-2">{metrics.totalProjects}</div>
        </div>
        <div className="p-6 border rounded-xl bg-card hover:border-primary/50 transition-colors shadow-sm">
          <div className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Total Target</div>
          <div className="text-4xl font-bold mt-2">{metrics.totalTargets}</div>
        </div>
        <div className="p-6 border rounded-xl bg-card hover:border-primary/50 transition-colors shadow-sm">
          <div className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Total Pemindaian</div>
          <div className="text-4xl font-bold mt-2">{metrics.totalScans}</div>
        </div>
        <div className="p-6 border rounded-xl bg-card hover:border-primary/50 transition-colors shadow-sm">
          <div className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Titik Akhir Ditemukan</div>
          <div className="text-4xl font-bold mt-2">{metrics.totalEndpoints}</div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Findings Summary */}
        <div className="p-6 border rounded-xl bg-card shadow-sm">
          <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
            Temuan Berdasarkan Tingkat Keparahan
            <span className="text-xs bg-secondary px-2 py-1 rounded-full">{totalFindings} Total</span>
          </h3>
          
          {metrics.findingsBySeverity.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground border border-dashed rounded-lg">
              Belum ada temuan kerentanan yang teridentifikasi.
            </div>
          ) : (
            <div className="space-y-4 mt-6">
              {metrics.findingsBySeverity.map((item: any) => {
                const percentage = totalFindings > 0 ? (item._count.severity / totalFindings) * 100 : 0;
                const barColor = item.severity === 'HIGH' || item.severity === 'CRITICAL' ? 'bg-red-500' : 
                                 item.severity === 'MEDIUM' ? 'bg-yellow-500' : 
                                 item.severity === 'LOW' ? 'bg-blue-500' : 'bg-gray-400';
                return (
                  <div key={item.severity} className="p-4 rounded-lg bg-background border flex flex-col gap-2">
                    <div className="flex justify-between items-center">
                      <span className={`font-semibold tracking-wide text-sm ${item.severity === 'HIGH' || item.severity === 'CRITICAL' ? 'text-red-500' : item.severity === 'LOW' ? 'text-blue-500' : item.severity === 'MEDIUM' ? 'text-yellow-500' : 'text-gray-400'}`}>
                        {item.severity}
                      </span>
                      <span className="text-lg font-bold">{item._count.severity}</span>
                    </div>
                    <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
                      <div className={`h-full ${barColor} transition-all duration-1000`} style={{ width: percentage + '%' }}></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Scans */}
        <div className="p-6 border rounded-xl bg-card shadow-sm">
          <h3 className="text-xl font-semibold mb-4">Pemindaian Terbaru</h3>
          
          {metrics.recentScans.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground border border-dashed rounded-lg">
              Belum ada pemindaian yang dijalankan.
            </div>
          ) : (
            <div className="space-y-3">
              {metrics.recentScans.map((scan: any) => (
                <div key={scan.id} className="p-3 border rounded-lg bg-background flex justify-between items-center group hover:border-primary/50 transition-colors">
                  <div className="truncate max-w-[200px] font-mono text-sm text-muted-foreground group-hover:text-foreground transition-colors">
                    {scan.target.url}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground">{new Date(scan.createdAt).toLocaleTimeString()}</span>
                    <span className={`text-xs px-2 py-1 rounded-full border ${scan.status === 'COMPLETED' ? 'bg-green-500/10 text-green-500 border-green-500/20' : 'bg-secondary text-foreground'}`}>
                      {scan.status}
                    </span>
                    {scan.status === 'COMPLETED' && (
                      <div className="flex items-center gap-1 ml-2">
                        <button 
                          onClick={() => window.electronAPI.exportReport(scan.id, 'pdf')}
                          className="text-[10px] px-2 py-1 rounded bg-red-500/10 text-red-500 hover:bg-red-500/20 transition"
                          title="Export PDF"
                        >PDF</button>
                        <button 
                          onClick={() => window.electronAPI.exportReport(scan.id, 'html')}
                          className="text-[10px] px-2 py-1 rounded bg-blue-500/10 text-blue-500 hover:bg-blue-500/20 transition"
                          title="Export HTML"
                        >HTML</button>
                        <button 
                          onClick={() => window.electronAPI.exportReport(scan.id, 'json')}
                          className="text-[10px] px-2 py-1 rounded bg-orange-500/10 text-orange-500 hover:bg-orange-500/20 transition"
                          title="Export JSON"
                        >JSON</button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
