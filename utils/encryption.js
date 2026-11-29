const crypto = require('crypto');

// AES-256-GCM encryption utilities for sensitive data
const ALGORITHM = 'aes-256-gcm';
// 32-byte key for AES-256, provided as hex string in env
const KEY_HEX = process.env.ENC_KEY;
if (!KEY_HEX) {
  throw new Error('Missing ENC_KEY environment variable for encryption');
}
const KEY = Buffer.from(KEY_HEX, 'hex');
if (KEY.length !== 32) {
  throw new Error('ENC_KEY must be 32 bytes (64 hex characters)');
}
const IV_LENGTH = 12; // 96 bits is recommended for GCM

/**
 * Encrypts plaintext using AES-256-GCM.
 * Returns hex-encoded string containing iv + authTag + ciphertext.
 */
function encrypt(text) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);
  const ciphertext = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, ciphertext]).toString('hex');
}

/**
 * Decrypts hex-encoded iv+authTag+ciphertext string back to plaintext.
 */
function decrypt(enc) {
  const data = Buffer.from(enc, 'hex');
  const iv = data.slice(0, IV_LENGTH);
  const authTag = data.slice(IV_LENGTH, IV_LENGTH + 16);
  const ciphertext = data.slice(IV_LENGTH + 16);
  const decipher = crypto.createDecipheriv(ALGORITHM, KEY, iv);
  decipher.setAuthTag(authTag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString('utf8');
}

module.exports = { encrypt, decrypt };