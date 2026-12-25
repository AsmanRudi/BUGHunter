// Seller's tool. The private key stays on this machine, outside the repository.
//   node scripts/license.js keygen
//   node scripts/license.js buat "Nama Pembeli" PRO 12 A1B2-C3D4-E5F6-7890
//   (tipe PRO|ENT, lama dalam bulan, ID komputer pembeli dari Pengaturan aplikasi)
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const KEY_FILE = path.join(os.homedir(), '.bughunter', 'license-private.pem');

function sign(privateKey, name, type, months, machine, now = new Date()) {
  const fullType = { PRO: 'PRO', ENT: 'ENTERPRISE' }[type];
  const id = String(machine || '').trim().toUpperCase();
  if (!name || !fullType || !(months > 0) || !/^([0-9A-F]{4}-){3}[0-9A-F]{4}$/.test(id)) {
    throw new Error('Isi: buat "Nama Pembeli" PRO|ENT <bulan> <ID-komputer>');
  }
  const expires = new Date(now);
  expires.setMonth(expires.getMonth() + months);
  const payload = Buffer.from(JSON.stringify({ name, type: fullType, machine: id, expires: expires.toISOString() }));
  return `${payload.toString('base64url')}.${crypto.sign(null, payload, privateKey).toString('base64url')}`;
}

module.exports = { sign };

if (require.main === module) {
  const [command, name, type, months, machine] = process.argv.slice(2);
  if (command === 'keygen') {
    if (fs.existsSync(KEY_FILE)) throw new Error(`Kunci sudah ada di ${KEY_FILE}; tidak ditimpa.`);
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
    fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true });
    fs.writeFileSync(KEY_FILE, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
    console.log(`Kunci privat: ${KEY_FILE}\nTempel kunci publik ini ke src/main/core/licenseKey.ts:\n`);
    console.log(publicKey.export({ type: 'spki', format: 'pem' }));
  } else if (command === 'buat') {
    console.log(sign(fs.readFileSync(KEY_FILE), name, type, Number(months), machine));
  } else {
    console.log('Perintah: keygen | buat "Nama Pembeli" PRO|ENT <bulan> <ID-komputer>');
  }
}
