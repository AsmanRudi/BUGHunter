import { contextBridge, ipcRenderer } from 'electron';

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  ping: () => ipcRenderer.invoke('ping'),
  getOrganizations: () => ipcRenderer.invoke('get-organizations'),
  createOrganization: (data: any) => ipcRenderer.invoke('create-organization', data),
  deleteOrganization: (id: string) => ipcRenderer.invoke('delete-organization', id),
  createAsset: (data: any) => ipcRenderer.invoke('create-asset', data),
  deleteAsset: (id: string) => ipcRenderer.invoke('delete-asset', id),
  getProjects: () => ipcRenderer.invoke('get-projects'),
  createProject: (data: any) => ipcRenderer.invoke('create-project', data),
  deleteProject: (id: string) => ipcRenderer.invoke('delete-project', id),
  updateProjectMode: (data: any) => ipcRenderer.invoke('update-project-mode', data),
  createTarget: (data: any) => ipcRenderer.invoke('create-target', data),
  deleteTarget: (id: string) => ipcRenderer.invoke('delete-target', id),
  addScopeRule: (data: any) => ipcRenderer.invoke('add-scope-rule', data),
  deleteScopeRule: (id: string) => ipcRenderer.invoke('delete-scope-rule', id),
  startScan: (targetId: string, options: any) => ipcRenderer.invoke('start-scan', targetId, options),
  stopScan: (targetId: string) => ipcRenderer.invoke('stop-scan', targetId),
  loginTarget: (targetId: string, account?: number) => ipcRenderer.invoke('login-target', targetId, account),
  logoutTarget: (targetId: string) => ipcRenderer.invoke('logout-target', targetId),
  getTargetSession: (targetId: string) => ipcRenderer.invoke('get-target-session', targetId),
  getScanResults: (targetId: string) => ipcRenderer.invoke('get-scan-results', targetId),
  deleteScan: (scanId: string) => ipcRenderer.invoke('delete-scan', scanId),
  getTargetEndpoints: (targetId: string) => ipcRenderer.invoke('get-target-endpoints', targetId),
  getTargetTechnologies: (targetId: string) => ipcRenderer.invoke('get-target-technologies', targetId),
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings: any) => ipcRenderer.invoke('save-settings', settings),
  getDashboardMetrics: () => ipcRenderer.invoke('get-dashboard-metrics'),
  exportReport: (scanId: string, format: 'json' | 'html' | 'pdf') => ipcRenderer.invoke('export-report', scanId, format),
  getAllFindings: () => ipcRenderer.invoke('get-all-findings'),
  generateReport: (projectId: string) => ipcRenderer.invoke('generate-report', projectId),
  retestFinding: (findingId: string) => ipcRenderer.invoke('retest-finding', findingId),
  importOpenApi: (targetId: string, jsonString: string) => ipcRenderer.invoke('import-openapi', targetId, jsonString),
  analyzeFinding: (findingId: string) => ipcRenderer.invoke('analyze-finding', findingId),
  
  login: (u: string, p: string) => ipcRenderer.invoke('login', u, p),
  logout: () => ipcRenderer.invoke('logout'),
  getUsers: () => ipcRenderer.invoke('get-users'),
  createUser: (u: string, p: string, r: string) => ipcRenderer.invoke('create-user', u, p, r),
  deleteUser: (id: string) => ipcRenderer.invoke('delete-user', id),
  
  getAssignments: (userId: string) => ipcRenderer.invoke('get-assignments', userId),
  assignUser: (userId: string, orgId: string) => ipcRenderer.invoke('assign-user', userId, orgId),
  unassignUser: (userId: string, orgId: string) => ipcRenderer.invoke('unassign-user', userId, orgId),
  
  getLicenseStatus: () => ipcRenderer.invoke('get-license-status'),
  activateLicense: (key: string) => ipcRenderer.invoke('activate-license', key),
  checkProjectLimit: () => ipcRenderer.invoke('check-project-limit'),
  
  runBenchmark: (targetUrl: string) => ipcRenderer.invoke('run-benchmark', targetUrl),
});
