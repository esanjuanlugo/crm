/** Nivel de fuerza de una contrasena: 0 = vacia, 1 debil, 2 media, 3 fuerte. */
export type PasswordStrength = 0 | 1 | 2 | 3;

/**
 * Estimacion sencilla para el indicador del registro (no es una regla de
 * validacion: el minimo real lo decide el formulario y Supabase).
 * - Debil: menos de 8 caracteres o un solo tipo de caracter.
 * - Media: 8 o mas con al menos 2 tipos (minusculas, mayusculas, numeros, simbolos).
 * - Fuerte: 10 o mas con al menos 3 tipos.
 */
export function passwordStrength(password: string): PasswordStrength {
  if (!password) return 0;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) =>
    re.test(password),
  ).length;
  if (password.length >= 10 && kinds >= 3) return 3;
  if (password.length >= 8 && kinds >= 2) return 2;
  return 1;
}

/** Formato basico de correo (algo@dominio.tld) para la validacion en linea. */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
