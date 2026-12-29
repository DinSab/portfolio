import { randomBytes, hkdfSync, createHash } from 'node:crypto';
// Run in a private terminal; save the generated key in your password manager.
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const key=Array.from(randomBytes(32),b=>alphabet[b & 31]).join('');
const token=Buffer.from(hkdfSync('sha256',Buffer.from(key),Buffer.from('fitness:v1'),Buffer.from('auth'),32)).toString('hex');
console.log('Private Fitness key (keep secret): '+key);
console.log('FITNESS_OWNER_SHA256='+createHash('sha256').update(token).digest('hex'));
