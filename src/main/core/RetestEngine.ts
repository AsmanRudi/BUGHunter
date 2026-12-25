import { ActiveScannerEngine } from './ActiveScannerEngine';
import { RetestInfo, StandardFinding } from './FindingEngine';
import { PassiveScanner } from './PassiveScanner';
import { ProbeClient, ProbeOptions } from './ProbeClient';
import { ScopeRule, ScanMode } from './ScopeEngine';

export type RetestResult = { status: 'STILL_PRESENT' | 'FIXED'; detail: string } | { status: null; detail: string };

const inconclusive = (detail: string): RetestResult => ({ status: null, detail });

/** Runs the same check again. Returns FIXED only when the endpoint answered normally and the problem is gone. */
export async function retest(
  info: RetestInfo,
  title: string,
  rootUrl: string,
  mode: ScanMode,
  rules: ScopeRule[],
  options: ProbeOptions = {}
): Promise<RetestResult> {
  if (info.authenticated && !options.session?.authenticated) {
    return inconclusive('Temuan ini ditemukan dalam keadaan login. Klik "Login ke Target" di halaman Pemindai, lalu uji ulang.');
  }

  if (info.secondAccount && !options.secondSession?.authenticated) {
    return inconclusive('Temuan ini memakai akun kedua. Klik "Login Akun Kedua" di halaman Pemindai, lalu uji ulang.');
  }
  if (info.scanner === 'form') return inconclusive('Temuan form diperiksa ulang dengan menjalankan scan baru.');

  const client = new ProbeClient(rootUrl, mode, rules, options);
  try {
    const base = await client.send(info.endpoint);
    const redirectsToLogin = base.status >= 300 && base.status < 400 && /log-?in|sign-?in|auth/i.test(String(base.headers.location));
    if ([401, 403, 429].includes(base.status) || base.status >= 500 || redirectsToLogin) {
      return inconclusive(`Endpoint menjawab HTTP ${base.status}; tidak bisa dipastikan sudah diperbaiki.`);
    }

    let present: boolean;
    if (info.scanner === 'passive') {
      const findings = PassiveScanner.analyze(
        { headers: base.headers, status: base.status, data: base.body } as any,
        base.url
      ).findings;
      // TLS checks need the live socket, which this request does not keep.
      if (/certificate|TLS|SSL/i.test(title)) return inconclusive('Temuan TLS diuji ulang dengan menjalankan scan baru.');
      present = findings.some(f => f.title === title);
    } else {
      const scanner = ActiveScannerEngine.scanners.find(s => s.getName() === info.scanner);
      if (!scanner) return inconclusive(`Pemeriksa "${info.scanner}" tidak tersedia.`);
      // Stored as JSON, so the parameter must be linked back to the endpoint's own object for injection.
      const param = info.endpoint.params?.find(p => p.name === info.param?.name && p.in === info.param?.in);
      if (info.param && !param) return inconclusive('Parameter yang diuji tidak ada lagi di data uji ulang.');
      const results: StandardFinding[] = await scanner.scan(info.endpoint, client, param);
      present = results.some(f => f.url === info.url);
    }

    return present
      ? { status: 'STILL_PRESENT', detail: 'Pengujian diulang dan masalah masih muncul.' }
      : { status: 'FIXED', detail: 'Pengujian diulang dan masalah tidak muncul lagi.' };
  } catch (e: any) {
    return inconclusive(`Uji ulang gagal: ${e.message}`);
  }
}
