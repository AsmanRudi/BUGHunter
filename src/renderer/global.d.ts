export {};

declare global {
  interface Window {
    electronAPI: {
      ping: () => Promise<string>;
      getOrganizations: () => Promise<any[]>;
      createOrganization: (data: { name: string; description?: string }) => Promise<any>;
      deleteOrganization: (id: string) => Promise<any>;
      createAsset: (data: { projectId: string; name: string; type?: string; environment?: string }) => Promise<any>;
      deleteAsset: (id: string) => Promise<any>;
      getProjects: () => Promise<any[]>;
      createProject: (data: { organizationId: string; name: string; description?: string }) => Promise<any>;
      deleteProject: (id: string) => Promise<any>;
      updateProjectMode: (data: { projectId: string; scanMode: string }) => Promise<any>;
      createTarget: (data: { assetId: string; url: string }) => Promise<any>;
      deleteTarget: (id: string) => Promise<any>;
      addScopeRule: (data: { scopeId: string; type: string; pattern: string }) => Promise<any>;
      deleteScopeRule: (id: string) => Promise<any>;
      startPassiveScan: (targetId: string) => Promise<any>;
      getScanResults: (targetId: string) => Promise<any[]>;
      deleteScan: (scanId: string) => Promise<any>;
      getTargetEndpoints: (targetId: string) => Promise<any[]>;
      getTargetTechnologies: (targetId: string) => Promise<any[]>;
      getSettings: () => Promise<any>;
      saveSettings: (data: { theme?: string; globalScanDelay?: number; sensitiveData?: string; openAiApiKey?: string; reportTitle?: string; reportLogo?: string }) => Promise<any>;
      getDashboardMetrics: () => Promise<any>;
      exportReport: (scanId: string, format: 'json' | 'html' | 'pdf') => Promise<{ success: boolean; filePath?: string; reason?: string }>;
      generateReport: (projectId: string) => Promise<{ success: boolean; filePath?: string; reason?: string }>;
      getAllFindings: () => Promise<any[]>;
      retestFinding: (findingId: string, status: string) => Promise<{ success: boolean; data?: any; reason?: string }>;
      importOpenApi: (targetId: string, jsonString: string) => Promise<{ success: boolean; count?: number; reason?: string }>;
      analyzeFinding: (findingId: string) => Promise<{ success: boolean; analysis?: string; reason?: string }>;
      
      // Auth Handlers
      login: (u: string, p: string) => Promise<{ success: boolean; user?: any; reason?: string }>;
      logout: () => Promise<{ success: boolean }>;
      getUsers: () => Promise<{ success: boolean; users?: any[]; reason?: string }>;
      createUser: (u: string, p: string, r: string) => Promise<{ success: boolean; user?: any; reason?: string }>;
      deleteUser: (id: string) => Promise<{ success: boolean; reason?: string }>;
      
      // Team Assignments
      getAssignments: (userId: string) => Promise<{ success: boolean; assignments?: any[]; reason?: string }>;
      assignUser: (userId: string, orgId: string) => Promise<{ success: boolean; reason?: string }>;
      unassignUser: (userId: string, orgId: string) => Promise<{ success: boolean; reason?: string }>;
      
      // Licensing & Billing
      getLicenseStatus: () => Promise<{ success: boolean; type?: string; reason?: string; licenseKey?: string; userRole?: string }>;
      activateLicense: (key: string) => Promise<{ success: boolean; type?: string; reason?: string }>;
      checkProjectLimit: () => Promise<{ success: boolean; allowed?: boolean; reason?: string }>;
      
      // Benchmark
      runBenchmark: (targetUrl: string) => Promise<{ success: boolean; results?: any; reason?: string }>;
    };
  }
}
