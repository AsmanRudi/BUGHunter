# 🏹 BugHunter Local Pro

> **Local-First Web Security Assessment Workstation**

A professional desktop application for authorized security testers, bug bounty hunters, and application security engineers to assess web targets, discover vulnerabilities, manage findings, and generate reports — all running locally without cloud dependencies.

<div align="center">

[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](https://opensource.org/licenses/ISC)
[![Electron](https://img.shields.io/badge/Electron-44+-black?logo=electron)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-19+-0088CC?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5+-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-3+-06B6D4?logo=tailwind-css)](https://tailwindcss.com/)
[![Prisma](https://img.shields.io/badge/Prisma-5+-2D9CDB?logo=prisma)](https://www.prisma.io/)
[![SQLite](https://img.shields.io/badge/SQLite-3+-003B57?logo=sqlite)](https://www.sqlite.org/)
[![Vite](https://img.shields.io/badge/Vite-8+-646CFF?logo=vite)](https://vitejs.dev/)
[![Windows](https://img.shields.io/badge/Windows-Desktop-0078D4?logo=windows)](https://www.microsoft.com/windows/)

</div>


---

## Lisensi PRO: Rp99.000 (Donasi)

Versi gratis dibatasi 2 proyek. Dengan donasi **Rp99.000** (sekali bayar) Anda mendapat lisensi **PRO** tanpa batas proyek, berlaku seterusnya untuk **1 komputer**.

Cara mendapatkannya:
1. Salin **ID Komputer** dari **Pengaturan → Lisensi & Penagihan** di aplikasi.
2. [Buat permintaan di GitHub Issues](https://github.com/AsmanRudi/BUGHunter/issues/new) berisi ID Komputer Anda. Penjual akan membalas dengan cara pembayaran. Halaman Issues bersifat publik, jadi jangan cantumkan data pribadi atau bukti transfer di sana.
3. Setelah pembayaran diterima, tempel kunci lisensi yang dikirim ke kolom aktivasi.

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Installation](#installation)
- [Running the Project](#running-the-project)
- [Building for Production](#building-for-production)
- [Environment & Configuration](#environment--configuration)
- [Database](#database)
- [Usage Guide](#usage-guide)
- [Security Model](#security-model)

## Overview

BugHunter Local Pro is a desktop security assessment workstation built for professionals who need a self-contained, offline-capable tool for web application security testing. The application provides a structured workflow: organize targets into projects and organizations, define scope boundaries, run passive and active scans, triage findings, track vulnerability lifecycles, and export professional reports.

Everything runs locally — the database, scanner engines, findings, evidence, and reports are stored on the user's machine. No cloud server, no hosted backend, no mandatory internet connection. Internet is only used when testing external scoped targets or when explicitly using the AI Security Analyst feature.

**Target Users**: Security researchers, bug bounty hunters, penetration testers, application security engineers, security consultants, web developers, DevSecOps engineers, and cybersecurity students.

- [Testing](#testing)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)
- [Developer](#developer)

---

## Features

### Dashboard & Metrics
- Real-time overview of total projects, targets, scans, endpoints, and findings
- Findings breakdown by severity (CRITICAL, HIGH, MEDIUM, LOW, INFORMATIONAL)
- Recent scans list with quick export actions (PDF, HTML, JSON)

### Organization & Project Management
- Multi-organization workspace with project hierarchy
- Assets (WEB, NETWORK, MOBILE) grouped under projects
- Targets with URL, protocol, port, environment, tags, and notes
- Scope rules engine: IN_SCOPE / OUT_OF_SCOPE patterns with wildcards and path matching
- Two scan modes: **Full Target** (same-origin boundary) and **Strict Scope** (rule-based whitelist)

### Scanning Engine
- **Passive Scanner**: HTTP headers, cookies, CORS, TLS certificates, technology fingerprints, exposed stack traces and directory listings, POST forms without an anti-CSRF token
- **Crawler**: follows in-scope links, redirects, scripts and forms, keeping query parameters and form fields (depth 3, up to 200 URLs)
- **Active Scanner**: opt-in, and only after you confirm you are authorized (see the table below)
- **Login to Target**: you log in by hand in an isolated window; no password is stored, and the session is dropped when the app closes
- **JavaScript rendering**: optional, for React/Vue pages; also records the API calls the page makes
- **OpenAPI import**: imported endpoints and parameters are actively tested
- **Stop button and coverage report**: each scan lists what was tested, what was skipped and why
- **Scope Guard**: every scanner request is checked by ScopeEngine before it is sent
- **Finding Engine**: fingerprint-based deduplication, confidence (CERTAIN / FIRM / TENTATIVE), evidence
- **Risk Scoring**: CRITICAL=10, HIGH=7, MEDIUM=4, LOW=1, capped at 100

#### Active checks

| Check | How it is confirmed |
|---|---|
| Reflected XSS | The input becomes a real HTML element |
| DOM XSS | The injected code runs in a browser (needs JavaScript rendering) |
| SQL injection | Database error, true/false condition, or controlled time delay |
| OS command injection | Computed `echo` output, or controlled time delay |
| Server-side template injection | The template expression is evaluated |
| Path traversal | A known system file is returned |
| SSRF | Fetched content appears in the response |
| HTTP header (CRLF) injection | A new response header is created |
| Open redirect | `Location` points to an external test domain |
| CORS | Arbitrary origin accepted with credentials |
| Sensitive files | `.env`, `.git`, SQL dumps, `phpinfo`, `server-status` match their format |
| Access control / IDOR | Compares responses between you, a visitor and a second account. Always verify manually |

POST, PUT and PATCH requests are off by default. DELETE is never sent. Links and forms that look like logout, delete or payment are skipped, but this relies on names, so test on a staging environment.

#### Not covered

Known CVEs in outdated components, blind SSRF, stored XSS, XXE, file upload, deserialization, JWT/session weaknesses, race conditions and business logic. Login through popup windows is not supported. **A clean result does not mean the site is secure.**

### Vulnerability Management
- Finding statuses: OPEN, FIXED, STILL_PRESENT (and RESOLVED, FALSE_POSITIVE, ACCEPTED_RISK are left out of the risk score)
- **Retest** runs the same check again and records an audit comment. It reports FIXED only when the endpoint answers normally and the problem is gone; otherwise the status is unchanged
- A fixed finding that reappears in a new scan becomes STILL_PRESENT
- Filter findings by severity
- Evidence storage with sensitive data redaction

### Reporting
- **HTML Report**: Professional styled report with severity color coding, evidence blocks, and custom branding (title + logo)
- **PDF Export**: Headless rendering via Electron printToPDF, A4 formatted
- **JSON Export**: Machine-readable scan data
- **Markdown Report**: Full project report generator with executive summary, findings detail, and asset intelligence appendix

### AI Security Analyst
- Bring-Your-Own-Key (BYOK) integration with OpenAI (GPT-4o-mini) or Google Gemini
- Automatic redaction of JWTs, Bearer tokens, passwords, and sensitive cookies before sending context to the AI
- Generates executive summary, attack scenario, and remediation guidance in Markdown

### Team & Access Control
- Role-based access control: OWNER, ADMIN, ANALYST, VIEWER
- Local user management with scrypt-sync password hashing
- Organization assignment for analysts
- License tier enforcement (FREE limited to 2 projects; PRO and ENTERPRISE unlimited)

### Licensing
- Offline license keys signed with Ed25519
- License expiry tracking

### OWASP Benchmark
- Benchmark integration is not yet implemented; no TP/FP/FN accuracy scores are currently available
- Do not use simulated or placeholder metrics to evaluate scanner coverage

### Electron Hardening
- `contextIsolation: true` — renderer process isolated from Node.js
- `nodeIntegration: false` — no direct Node access from UI
- `sandbox: true` — hardened renderer
- Strict Content-Security-Policy enforced on all responses
- External navigation blocked; new window creation denied
- All target-supplied content sanitized before rendering


## Tech Stack

| Layer | Technology |
|-------|------------|
| Desktop Shell | Electron 44+ |
| UI Framework | React 19+ |
| Language | TypeScript 5+ |
| Build Tool | Vite 8+ |
| Styling | Tailwind CSS 3, tailwindcss-animate, autoprefixer, PostCSS |
| UI Primitives | Lucide React, Radix UI, class-variance-authority, clsx, tailwind-merge |
| Backend Runtime | Node.js (Electron Main Process) |
| Database ORM | Prisma 5+ |
| Database | SQLite (local file) |
| HTTP Client | Axios |
| HTML Parsing | Cheerio |
| Security | Electron safeStorage, scrypt password hashing, CSP, context isolation |

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Renderer Process (React UI)              │
│  Dashboard │ Projects │ Scanner │ Findings │ Settings       │
│  Tailwind CSS │ shadcn-style components │ Lucide icons      │
└───────────────────────────┬─────────────────────────────────┘
                            │ IPC (contextBridge / preload)
                            │ contextIsolation + sandbox
┌───────────────────────────▼─────────────────────────────────┐
│                    Main Process (Node.js)                   │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────────┐ │
│  │ Auth     │  │ Projects │  │ Scanner  │  │ Dashboard  │ │
│  │ Handlers │  │ Handlers │  │ Handlers │  │ Handlers   │ │
│  └──────────┘  └──────────┘  └──────────┘  └────────────┘ │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────────┐ │
│  │ Findings │  │ Reports  │  │ AI       │  │ License    │ │
│  │ Handlers │  │ Handlers │  │ Handlers │  │ Handlers   │ │
│  └──────────┘  └──────────┘  └──────────┘  └────────────┘ │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────────┐ │
│  │ Settings │  │ Benchmark│  │ Team     │  │ License    │ │
│  │ Handlers │  │ Handlers │  │ Handlers │  │ Handlers   │ │
│  └──────────┘  └──────────┘  └──────────┘  └────────────┘ │
│                                                             │
│  Core Engines:                                              │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────────┐ │
│  │ScopeEngine│ │HttpEngine│ │PassiveTag│ │FindingEngy │ │
│  │(Target    │ │(Axios +  │ │(Headers, │ │(Dedup,     │ │
│  │ Guard)    │ │Crawler)  │ │Cookies,  │ │Fingerprint)│ │
│  │           │ │          │ │CORS, TLS)│ │            │ │
│  └──────────┘  └──────────┘  └──────────┘  └────────────┘ │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────────┐ │
│  │ActiveScan│ │Crawler   │ │RiskEngine│ │AiAnalyzer  │ │
│  │(Modular  │ │(BFS +    │ │(Scoring) │ │(OpenAI/    │ │
│  │Plugins)  │ │Concurrency)       │ │Gemini +    │ │
│  │          │ │          │ │          │ │Redaction)  │ │
│  └──────────┘  └──────────┘  └──────────┘  └────────────┘ │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────────┐ │
│  │ReportEng │ │ReportEng │ │OpenApi   │ │Benchmark   │ │
│  │(HTML/PDF)│ │(Markdown)│ │Parser    │ │Engine      │ │
│  └──────────┘  └──────────┘  └──────────┘  └────────────┘ │
│  ┌──────────┐  ┌──────────┐                                 │
│  │CryptoEng │ │License   │                                 │
│  │(safeStor)│ │Engine    │                                 │
│  └──────────┘  └──────────┘                                 │
│                                                             │
│  Database: Prisma → SQLite (local file)                    │
└─────────────────────────────────────────────────────────────┘
```

**Data Flow:**
1. User configures a target within a project scope
2. ScannerEngine validates target URL via TargetEngine
3. ScopeEngine checks authorization (FULL_TARGET or STRICT_SCOPE)
4. HttpEngine makes request, PassiveScanner analyzes response
5. Crawler discovers endpoints under scope enforcement
6. ActiveScannerEngine runs modular scanners on endpoints
7. FindingEngine deduplicates and stores findings
8. RiskEngine recalculates asset risk scores
9. Results persist to SQLite via Prisma
10. UI displays findings, enables triage, AI analysis, report export

| Packaging | electron-builder (portable Windows build) |
| Testing | Vitest |


## Project Structure

```
BUGHunter/
├── src/
│   ├── main/                  # Electron Main Process
│   │   ├── main.ts            # Entry point, window creation, IPC registration
│   │   ├── preload/           # Preload scripts (contextBridge exposure)
│   │   ├── db/                # Prisma client setup
│   │   ├── ipc/               # IPC Handlers (one file per domain)
│   │   │   ├── authHandlers.ts, aiHandlers.ts, benchmarkHandlers.ts
│   │   │   ├── dashboardHandlers.ts, findingsHandlers.ts
│   │   │   ├── licenseHandlers.ts, projectHandlers.ts
│   │   │   ├── reportHandlers.ts, scannerHandlers.ts
│   │   │   ├── settingsHandlers.ts, validation.ts
│   │   └── core/              # Core engine modules
│   │       ├── HttpEngine.ts, ActiveScannerEngine.ts, PassiveScanner.ts
│   │       ├── Crawler.ts, ScopeEngine.ts, TargetEngine.ts
│   │       ├── FindingEngine.ts, RiskEngine.ts, AiAnalyzer.ts
│   │       ├── ReportEngine.ts, ReportingEngine.ts, BenchmarkEngine.ts
│   │       ├── LicenseEngine.ts, OpenApiParser.ts, CryptoEngine.ts
│   │       ├── VerificationEngine.ts, AsyncQueue.ts
│   │       ├── ProbeClient.ts, RetestEngine.ts, endpoints.ts, csrf.ts
│   │       ├── analyzers/     # Passive analyzers
│   │       └── scanners/      # Active checks (IActiveScanner interface)
│   │   └── scan/              # BrowserSession: target login and JavaScript rendering
│   └── renderer/              # React UI (Electron Renderer)
│       ├── index.tsx          # React entry point
│       ├── App.tsx            # Main layout (sidebar nav, header, tab routing)
│       ├── index.css          # Tailwind base styles
│       ├── global.d.ts        # Type declarations for electronAPI
│       ├── lib/               # Shared utilities
│       └── pages/             # Page components
│           ├── Dashboard.tsx, Login.tsx, Projects.tsx
│           ├── Scanner.tsx, Findings.tsx, Settings.tsx
├── prisma/
│   └── schema.prisma          # Database schema (SQLite, Prisma ORM)
├── data/
│   └── database.db            # Local SQLite database (gitignored)
├── docs/                      # Documentation assets
│   └── images/                # Screenshots, diagrams (gitignored)
├── tests/                     # Test files
├── package.json
├── tsconfig.json
├── tsconfig.main.json
├── tsconfig.node.json
├── vite.config.ts
├── tailwind.config.js
├── postcss.config.js
└── README.md
```


## Installation

### Prerequisites
- **Node.js** (LTS version recommended)
- **npm** or equivalent package manager

### Clone & Install
```bash
git clone https://github.com/AsmanRudi/BUGHunter.git
cd BUGHunter
npm install
```
On first install, the `postinstall` script automatically runs `prisma generate` to produce the Prisma Client.

The database is not part of the repository. Create it once:
```bash
npx prisma db push
```

## Running the Project

### Development Mode
```bash
npm run dev
```
Runs two concurrent processes:
- **Vite dev server** — serves React renderer on `http://localhost:5173`
- **Electron** — compiles main process TypeScript and launches the window, waiting for Vite server via `wait-on`

### Production Build
```bash
npm run build
```
Build pipeline:
1. `prisma generate` — regenerate Prisma Client
2. `npm run build:vite` — compile React UI to `dist/renderer/`
3. `npm run build:electron` — compile main process to `dist/main/`
4. `electron-builder` — package into standalone executable

Output is in `release/` directory.

### Run Packaged App
```bash
npm start
```
Launches Electron app from built `dist/` output.

## Environment & Configuration

BugHunter Local Pro is a local-first application. It does **not** require a `.env` file for core operation. Configuration is stored in the local SQLite database (`UserSettings` table) and persisted across sessions.

### Configuration Options (Settings UI)

| Setting | Description |
|---------|-------------|
| **Theme** | Dark or Light mode (stored in `UserSettings.theme`) |
| **Global Scan Delay** | Delay between scan requests in milliseconds (default: 500ms) |
| **Sensitive Data** | Token/auth string encrypted at rest using Electron `safeStorage` (DPAPI on Windows, Keychain on macOS) |
| **OpenAI API Key** | API key for AI Security Analyst feature, encrypted at rest. Supports OpenAI (`sk-...`) and Google Gemini keys |
| **Report Title** | Custom title displayed on generated reports (default: "BugHunter Pro - Scan Report") |
| **Report Logo** | Base64-encoded logo image embedded in HTML/PDF reports |

### License Keys

Lisensi diperiksa tanpa internet. Setiap kunci hanya berlaku di **satu komputer** dan sampai tanggal tertentu.

| Tipe | Batas |
|------|-------|
| FREE | Maksimal 2 proyek |
| PRO (donasi Rp99.000) / ENTERPRISE | Proyek tanpa batas |

#### Untuk pembeli: cara aktivasi
1. Buka aplikasi dan login.
2. Buka **Pengaturan → Lisensi & Penagihan**.
3. Salin **ID Komputer** (contoh: `A1B2-C3D4-E5F6-7890`). Klik kotaknya, lalu tekan `Ctrl+C`.
4. Kirim ID Komputer, nama Anda, dan paket yang dibeli ke penjual.
5. Tempel kunci lisensi dari penjual ke kolom aktivasi, lalu klik **Aktivasi**.

Ganti komputer atau instal ulang Windows membuat ID berubah. Hubungi penjual untuk kunci baru.

#### Untuk penjual: cara membuat kunci
Jalankan di folder project, di komputer yang menyimpan kunci privat:
```bash
node scripts/license.js buat "Nama Pembeli" PRO 1200 A1B2-C3D4-E5F6-7890   # paket donasi Rp99.000
```
Urutannya: nama, tipe (`PRO` atau `ENT`), lama berlaku dalam bulan (`1200` = praktis selamanya), lalu ID Komputer pembeli. Kirim teks yang muncul kepada pembeli.

- Kunci privat ada di `~/.bughunter/license-private.pem`. Cadangkan, dan jangan pernah dibagikan atau di-commit.
- `node scripts/license.js keygen` hanya untuk membuat pasangan kunci pertama. Tempel kunci publiknya ke `src/main/core/licenseKey.ts`, lalu build ulang aplikasi.
- Orang yang memiliki kode sumber tetap bisa menghapus pengecekan lisensi.


## Database

BugHunter Local Pro uses **SQLite** managed by **Prisma ORM**. Database location:
- **Development**: `data/database.db` (project root)
- **Packaged/Production**: `app.getPath('userData')/database.db`

### Schema Overview
```
UserSettings │ Theme, scan delay, encrypted tokens, API keys, license info, report branding
User         │ Local user accounts (username, hashed password, role)
Organization │ Org workspace containers
UserOrganization │ Many-to-many link between users and organizations
Project      │ Projects within organizations (scanMode: FULL_TARGET / STRICT_SCOPE)
Asset        │ Assets grouped under projects (WEB, NETWORK, MOBILE)
Target       │ Target URLs with hostname, protocol, port, scope status, tags
Scope        │ Scope definition per project
ScopeRule    │ IN_SCOPE / OUT_OF_SCOPE pattern rules (wildcard + path support)
Scan         │ Scan records linked to targets (RUNNING / COMPLETED / FAILED / CANCELLED)
Finding      │ Vulnerability findings with fingerprint, severity, confidence, status, evidence, retest data
FindingComment │ Audit comments on findings (retest logs, etc.)
Endpoint     │ Discovered endpoints (URL, method, source, parameter names)
Technology   │ Detected technologies with confidence level
```
Databases from earlier versions get the new nullable columns (`Scan.summary`, `Finding.retest`, `Endpoint.params`) automatically at startup; existing rows are kept. Retest data may contain parameter values from the target and is never exported in reports.

All relationships use Prisma foreign key constraints with `onDelete: Cascade`. Finding deduplication uses unique constraint on `[targetId, fingerprint]`.




## Usage Guide

### First Launch
1. Run the application
2. On first launch with empty database, a default user is auto-created: **`admin` / `admin`** (role: OWNER)
3. Log in and immediately change the default password
4. Navigate to **Settings → Team** to create additional users

### Project & Scope Management
1. Go to **Projects** page
2. Create an **Organization** (e.g., "Personal Lab")
3. Create a **Project** within the organization
4. Add **Assets** (WEB, NETWORK, MOBILE)
5. Add **Targets** with URLs
6. Configure **Scope Rules** for STRICT_SCOPE mode:
   - IN_SCOPE patterns: `*.example.com`, `example.com/admin/*`
   - OUT_OF_SCOPE patterns to exclude domains/paths

**Scan Modes:**
- **Full Target**: Allows requests to same origin as target
- **Strict Scope**: Only allows requests matching IN_SCOPE rules

### Scanning
1. Open **Scanner** and select organization, project, asset and target
2. Optional: **Login ke Target** (log in, then close the window). For access-control checks also use **Login Akun Kedua**
3. Choose **Pasif** or **Aktif**; optionally **Jalankan JavaScript** and **Uji POST/PUT/PATCH**
4. Click **Mulai Scan Baru**; **Hentikan** stops it and keeps what was found
5. See **Riwayat Scan** (findings and coverage), **Endpoints** and **Teknologi**

**Import OpenAPI:** on the Endpoints tab, import an OpenAPI v2/v3 JSON file, then run an active scan.

The delay between requests is set in **Settings** (default 500 ms), so large active scans take a while.

### Findings & Reports
1. Go to **Findings** page
2. Filter by severity (ALL, CRITICAL, HIGH, MEDIUM, LOW, INFORMATIONAL)
3. Each finding shows: title, severity, confidence, status, description, evidence, timestamp
4. **Retest**: run the check again (log in first if the finding was found while logged in)
5. **AI Analysis**: Click "✨ AI Analysis" for automated analysis (requires API key)
6. **Generate Report**: Select project, click "Generate Report" for Markdown export

**Export (Dashboard):** Export scans to PDF, HTML, or JSON from Recent Scans panel.

### AI Security Analyst
1. Go to **Settings**, enter OpenAI or Gemini API key
2. Key is encrypted using Electron's `safeStorage`
3. Click **✨ AI Analysis** on findings
4. Analyzer redacts sensitive data, sends to AI, returns Markdown analysis

**Note:** AI feature requires internet. All other scanning works offline.

### Team & Licensing
**Roles:**
- **OWNER**: Full access, cannot be deleted if last
- **ADMIN**: Full access
- **ANALYST**: Access to assigned organizations
- **VIEWER**: Read-only access

**License & Billing:**
- View/activate license keys
- FREE tier limited to 2 projects

**Benchmark (ADMIN/OWNER only):**
- Enter target URL
- Runs evaluation measuring TP/FP/FN rates

## Security Model

BugHunter Local Pro is built on an **Authorization-First** principle. The application is designed strictly for testing authorized targets within defined scopes.

### Scope Enforcement
The **ScopeEngine** is the central gatekeeper for every network request:
- **FULL_TARGET mode**: Uses `isSameOrigin()` to verify target matches original origin (protocol + hostname + port)
- **STRICT_SCOPE mode**: Evaluates URLs against IN_SCOPE/OUT_OF_SCOPE rules using proper URL parsing. OUT_OF_SCOPE takes priority.

Scope is checked for the initial request, every crawled URL and redirect, and every active test request. While rendering JavaScript, out-of-scope data requests and all non-GET requests are blocked; scripts, styles and images may still load from other hosts, as in a normal browser. The login window behaves like a normal browser.

### Electron Hardening

| Measure | Implementation |
|---------|---------------|
| Context Isolation | `contextIsolation: true` |
| Node Integration | `nodeIntegration: false` |
| Sandbox | `sandbox: true` |
| CSP | Strict headers via `webRequest.onHeadersReceived`, `default-src 'self'` |
| Navigation | `will-navigate` blocks non-file/non-localhost URLs |
| Window Creation | `setWindowOpenHandler` denies new windows |
| Sensitive Data | Encrypted via Electron `safeStorage` (DPAPI/Keychain) |
| Passwords | scrypt-sync hashing with random salt |
| Reports | Sensitive tokens/passwords/cookies redacted; content from the target is HTML-escaped |

### Safe Scanning Boundaries
**Does not include:** data extraction, brute force, DoS, malware, mass Internet scanning.

Active checks do send real attack payloads. To prove a flaw they may read a system file (such as `/etc/passwd`), run `echo` or `sleep` on the server, or add a database delay.

### Legal and Logging
Every request, passive or active, is normally recorded in the target's server, firewall or CDN logs with your IP address, and active payloads look like an attack. **Only test systems you own or have written permission to test.** Unauthorized access is a crime (in Indonesia, UU ITE Article 30). The app does not try to hide its activity.

## Testing

Uses **Vitest** for unit testing. Test files in `tests/` directory and alongside source files with `.test.ts` suffix.

### Run Tests
```bash
npx vitest run
```

### Test Coverage
- **TargetEngine**: URL normalization and validation
- **ScopeEngine**: `isSameOrigin`, `matchesPattern` (wildcard/exact)
- **Crawler**: Queue dedup, concurrency, depth limiting
- **FindingEngine**: Fingerprint generation, merge/dedup
- **ReportEngine**: Markdown report generation
- **BenchmarkEngine**: Performance tracking; OWASP accuracy benchmark is not yet implemented
- **AsyncQueue**: Concurrency, pause/resume, abort handling
- **Test lab** (`tests/lab`): the active checks against a local, deliberately vulnerable app with safe counterparts. Command injection, time-based SQL injection and header injection are simulated there, so these numbers are not real-world accuracy

### Pre-PR Quality Gates
```bash
npx tsc --noEmit
npx tsc -p tsconfig.main.json --noEmit
npx vitest run
npm run build
```

## Roadmap

BugHunter Local Pro follows a 28-phase development roadmap for the commercial desktop edition:

- **Phase 1–4**: Target Engine, Scan Modes, Target Guard, Crawler
- **Phase 5–8**: Passive Scanner (Headers, Cookies, CORS, TLS, Tech), Finding Engine, Verification, Evidence Engine
- **Phase 9–14**: Active Scanner, Vulnerability Lifecycle, Asset Management, Risk Scoring, Report Engine (HTML/JSON/PDF/Markdown), Retest Engine
- **Phase 15–19**: OpenAPI Parsing, Team + RBAC, AI Security Analyst, Billing & License Management
- **Phase 21–26**: Electron Production Build, Benchmark Engine, Performance Optimization, Security Hardening

## Contributing

Contributions welcome. Please follow these guidelines:

1. Respect the **Authorization-First** principle
2. Scope enforcement must not be bypassable
3. No destructive features (exploitation, brute force, DoS)
4. Follow existing redaction/encryption patterns for sensitive data
5. Run type-checking and tests before submitting

## License

This project is licensed under the **ISC License**. See the [LICENSE](LICENSE) file for details.

## Developer

**Asman Rudi** — Security researcher and developer.

- GitHub: [@AsmanRudi](https://github.com/AsmanRudi)
- Repository: [github.com/AsmanRudi/BUGHunter](https://github.com/AsmanRudi/BUGHunter)

---

*Built for authorized security testing. Use responsibly.*
