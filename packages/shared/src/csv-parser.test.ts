import { describe, it, expect } from 'vitest';
import { parseCsvText } from './csv-parser.js';

describe('parseCsvText', () => {
  it('parses english headers with all required fields', () => {
    const csv = `firstName,lastName,phone,referrerName
Mario,Rossi,3331234567,Luigi
Anna,Bianchi,3389876543,Giuseppe`;
    const r = parseCsvText(csv);
    expect(r.errors).toHaveLength(0);
    expect(r.ok).toHaveLength(2);
    expect(r.ok[0]?.firstName).toBe('Mario');
    expect(r.ok[0]?.phoneE164).toBe('+393331234567');
    expect(r.ok[0]?.referrerName).toBe('Luigi');
  });

  it('parses italian headers (alias)', () => {
    const csv = `nome,cognome,telefono,referente
Mario,Rossi,3331234567,Luigi`;
    const r = parseCsvText(csv);
    expect(r.errors).toHaveLength(0);
    expect(r.ok[0]?.firstName).toBe('Mario');
    expect(r.ok[0]?.referrerName).toBe('Luigi');
  });

  it('handles BOM and trims values', () => {
    const csv = `﻿nome,telefono\n  Mario  ,  3331234567  `;
    const r = parseCsvText(csv);
    expect(r.errors).toHaveLength(0);
    expect(r.ok[0]?.firstName).toBe('Mario');
  });

  it('reports errors for invalid phones with row numbers', () => {
    const csv = `nome,telefono\nMario,3331234567\nAnna,not-a-number\nLuigi,123`;
    const r = parseCsvText(csv);
    expect(r.ok).toHaveLength(1);
    expect(r.errors).toHaveLength(2);
    expect(r.errors[0]?.row).toBe(3);
    expect(r.errors[1]?.row).toBe(4);
  });

  it('accepts optional fields empty', () => {
    const csv = `nome,telefono,email,cf,referente
Mario,3331234567,,,`;
    const r = parseCsvText(csv);
    expect(r.errors).toHaveLength(0);
    expect(r.ok[0]?.email).toBe('');
  });

  it('accepts email when valid', () => {
    const csv = `nome,telefono,email
Mario,3331234567,mario@example.it`;
    const r = parseCsvText(csv);
    expect(r.errors).toHaveLength(0);
    expect(r.ok[0]?.email).toBe('mario@example.it');
  });

  it('rejects malformed email', () => {
    const csv = `nome,telefono,email
Mario,3331234567,not-an-email`;
    const r = parseCsvText(csv);
    expect(r.errors).toHaveLength(1);
    expect(r.ok).toHaveLength(0);
  });

  it('counts totalRows correctly', () => {
    const csv = `nome,telefono\nA,3331111111\nB,3332222222\nC,bad`;
    const r = parseCsvText(csv);
    expect(r.totalRows).toBe(3);
  });
});
