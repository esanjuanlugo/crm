# Moneda: solo MXN (selector de moneda desactivado)

Por ahora el producto es solo para México. El selector de moneda está
oculto detrás de un feature flag y toda la app trabaja en **MXN**. La
lógica de multimoneda (contexto en `useAuth`, `CurrencyMenu`,
`DealsSettings`, `CURRENCIES`, `accounts.default_currency`,
`deals.currency` y las traducciones) sigue en el código, lista para
volver a usarse.

## Qué hace el flag

`NEXT_PUBLIC_ENABLE_CURRENCY_SELECTOR` se lee en
`src/lib/features.ts` (`CURRENCY_SELECTOR_ENABLED`). Por defecto vale
`false`.

| | Apagado (default) | Encendido (`true`) |
| --- | --- | --- |
| Botón de moneda en la barra superior | Oculto | Visible |
| Campo "Moneda" en el formulario de oportunidad | Oculto | Visible |
| Moneda activa (`defaultCurrency` de `useAuth`) | Siempre `MXN` | La de la cuenta (`accounts.default_currency`) |
| Formato de montos (`formatCurrency`, `formatCurrencyShort`) | Siempre `MXN` | La moneda de la oportunidad o la cuenta |
| Oportunidades nuevas (formulario y automatizaciones) | `currency = 'MXN'` | La moneda de la cuenta o la elegida |

El punto único de decisión es `resolveCurrency()` en
`src/lib/currency.ts`. Los montos no se convierten: solo cambia la
moneda con la que se muestran y se guardan las nuevas. La base de datos
no se toca: el default de `deals.currency` sigue siendo el de las
migraciones. Al editar una oportunidad existente se conserva la moneda
que ya tenía guardada.

## Cómo reactivar el selector

1. En `.env.local`, poner:

   ```env
   NEXT_PUBLIC_ENABLE_CURRENCY_SELECTOR=true
   ```

2. Volver a compilar. Las variables `NEXT_PUBLIC_*` se incrustan en el
   build, así que reiniciar el servidor no alcanza:
   - Node: `npm run build && npm start`.
   - Docker: `docker compose up -d --build` (el `docker-compose.yml` ya
     pasa la variable como build arg).

Para volver a ocultarlo, poner `false` (o borrar la variable) y
recompilar.
