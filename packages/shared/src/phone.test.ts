import { describe, it, expect } from 'vitest';
import { normalizePhone, tryNormalizePhone, isItalian, InvalidPhoneError } from './phone.js';

describe('normalizePhone (default region IT)', () => {
  it('normalizes already-E164 number', () => {
    expect(normalizePhone('+393331234567').e164).toBe('+393331234567');
  });

  it('normalizes IT mobile with national prefix', () => {
    expect(normalizePhone('3331234567').e164).toBe('+393331234567');
  });

  it('strips spaces, dashes, parens', () => {
    expect(normalizePhone('333 123 4567').e164).toBe('+393331234567');
    expect(normalizePhone('333-123-4567').e164).toBe('+393331234567');
    expect(normalizePhone('(333) 1234567').e164).toBe('+393331234567');
  });

  it('handles 0039 prefix', () => {
    expect(normalizePhone('00393331234567').e164).toBe('+393331234567');
  });

  it('detects mobile vs fixed line', () => {
    expect(normalizePhone('3331234567').isMobile).toBe(true);
  });

  it('returns Italian country', () => {
    expect(normalizePhone('3331234567').country).toBe('IT');
  });

  it('throws InvalidPhoneError on garbage', () => {
    expect(() => normalizePhone('not a number')).toThrow(InvalidPhoneError);
  });

  it('throws on too short input', () => {
    expect(() => normalizePhone('123')).toThrow(InvalidPhoneError);
  });
});

describe('tryNormalizePhone (no throw)', () => {
  it('returns null on invalid', () => {
    expect(tryNormalizePhone('garbage')).toBeNull();
  });

  it('returns parsed on valid', () => {
    expect(tryNormalizePhone('3331234567')?.e164).toBe('+393331234567');
  });
});

describe('isItalian', () => {
  it('returns true for +39', () => {
    expect(isItalian('+393331234567')).toBe(true);
  });

  it('returns false for non-+39', () => {
    expect(isItalian('+14155551234')).toBe(false);
  });
});
