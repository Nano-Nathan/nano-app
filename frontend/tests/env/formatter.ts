import { STORES_DEFINE } from '@nano-app/core/const';

// A zone behind UTC, where a day read as a moment would show the day before
process.env.TZ = 'America/Argentina/Buenos_Aires';

// Stores of formatter.test.tsx, as `withNanoApp` writes them: set before the frontend loads
Object.assign(globalThis, {
  [STORES_DEFINE]: JSON.stringify(
    Object.entries({
      app: {
        type: 'app',
        data: { i18n: { es: { 'nano.table.true': 'Sí', 'nano.table.false': 'No' } } },
      },
    }),
  ),
});
