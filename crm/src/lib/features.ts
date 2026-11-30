/**
 * Feature flags de la app (se leen en build: las variables
 * NEXT_PUBLIC_* quedan incrustadas en el bundle del cliente).
 */

/**
 * Selector de moneda (multimoneda). Apagado por defecto: el producto es
 * solo para Mexico y toda la app usa MXN. Para reactivarlo, poner
 * NEXT_PUBLIC_ENABLE_CURRENCY_SELECTOR=true y volver a compilar
 * (ver docs/currency.md).
 */
export const CURRENCY_SELECTOR_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_CURRENCY_SELECTOR === 'true';

/** Moneda unica cuando el selector esta apagado. */
export const FIXED_CURRENCY = 'MXN';
