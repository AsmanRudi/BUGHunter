import { execFileSync } from 'child_process';
import { createHash } from 'crypto';
import * as os from 'os';

/** Short, stable ID of this computer. Hashed so the raw Windows identifier never leaves it. */
export function getMachineId(): string {
  // shortcut: only Windows is built; elsewhere the host name is used, which the user can change.
  const raw = process.platform === 'win32'
    ? execFileSync('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid', '/reg:64'], { encoding: 'utf8', windowsHide: true })
        .match(/MachineGuid\s+REG_SZ\s+(\S+)/)![1]
    : os.hostname();
  return createHash('sha256').update(raw).digest('hex').slice(0, 16).toUpperCase().match(/.{4}/g)!.join('-');
}
