import { describe, it, expect, beforeAll } from 'vitest';
import { encrypt, decrypt, piiHash, maskEmail, maskPhone } from './encryption.js';

beforeAll(() => {
  process.env.ENCRYPTION_KEY = '0'.repeat(64);
});

describe('encryption (AEAD)', () => {
  it('round-trips ASCII', () => {
    const out = decrypt(encrypt('hello world'));
    expect(out).toBe('hello world');
  });

  it('round-trips Italian text with accents', () => {
    const txt = 'Sì grazie, questa è una prova: àèìòù €';
    expect(decrypt(encrypt(txt))).toBe(txt);
  });

  it('round-trips long PII (90 chars)', () => {
    const txt = 'a'.repeat(90);
    expect(decrypt(encrypt(txt))).toBe(txt);
  });

  it('produces different ciphertexts for the same plaintext (random IV)', () => {
    const a = encrypt('same input');
    const b = encrypt('same input');
    expect(a).not.toBe(b);
  });

  it('throws on tampered ciphertext (auth tag fails)', () => {
    const ct = encrypt('hello');
    const buf = Buffer.from(ct, 'base64');
    buf[20]! ^= 0xff; // bit flip
    expect(() => decrypt(buf.toString('base64'))).toThrow();
  });

  it('throws if ENCRYPTION_KEY is wrong length', () => {
    process.env.ENCRYPTION_KEY = 'short';
    expect(() => encrypt('x')).toThrow(/ENCRYPTION_KEY/);
    process.env.ENCRYPTION_KEY = '0'.repeat(64);
  });
});

describe('piiHash (deterministic for lookup)', () => {
  it('produces stable hash for the same input', () => {
    expect(piiHash('+393331234567')).toBe(piiHash('+393331234567'));
  });

  it('is case-insensitive (email lookup)', () => {
    expect(piiHash('Mario.Rossi@Example.IT')).toBe(piiHash('mario.rossi@example.it'));
  });

  it('is whitespace-tolerant', () => {
    expect(piiHash('  hello  ')).toBe(piiHash('hello'));
  });

  it('produces different hashes for different inputs', () => {
    expect(piiHash('a')).not.toBe(piiHash('b'));
  });
});

describe('maskPhone / maskEmail', () => {
  it('masks phone keeping last 4 digits', () => {
    expect(maskPhone('+39 333 1234567')).toBe('***4567');
  });

  it('handles short inputs gracefully', () => {
    expect(maskPhone('12')).toBe('***');
  });

  it('masks email keeping first 2 chars + domain', () => {
    expect(maskEmail('mario.rossi@example.it')).toBe('ma***@example.it');
  });

  it('handles single-char local part', () => {
    expect(maskEmail('a@b.it')).toBe('a***@b.it');
  });
});
