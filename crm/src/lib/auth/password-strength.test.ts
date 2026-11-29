import { describe, expect, it } from 'vitest';
import { isValidEmail, passwordStrength } from './password-strength';

describe('passwordStrength', () => {
  it('is 0 for an empty password', () => {
    expect(passwordStrength('')).toBe(0);
  });

  it('is weak when short or a single kind of character', () => {
    expect(passwordStrength('abc12')).toBe(1);
    expect(passwordStrength('abcdefghijkl')).toBe(1);
    expect(passwordStrength('Ab1!')).toBe(1);
  });

  it('is medium with 8+ characters and 2 kinds', () => {
    expect(passwordStrength('abcdef12')).toBe(2);
    expect(passwordStrength('Abcdefgh')).toBe(2);
  });

  it('is strong with 10+ characters and 3 kinds', () => {
    expect(passwordStrength('Abcdefgh12')).toBe(3);
    expect(passwordStrength('abcdefg12!')).toBe(3);
  });
});

describe('isValidEmail', () => {
  it('accepts normal addresses', () => {
    expect(isValidEmail('ana@ejemplo.com')).toBe(true);
    expect(isValidEmail(' ana.perez+crm@mi-dominio.mx ')).toBe(true);
  });

  it('rejects incomplete addresses', () => {
    expect(isValidEmail('')).toBe(false);
    expect(isValidEmail('ana')).toBe(false);
    expect(isValidEmail('ana@ejemplo')).toBe(false);
    expect(isValidEmail('ana @ejemplo.com')).toBe(false);
  });
});
