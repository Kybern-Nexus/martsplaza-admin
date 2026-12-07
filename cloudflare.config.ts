import { defineConfig, defineWorker } from 'cf/config';

export default defineConfig({
  accountId: '066b309c0855a8a623bf17e2c3903bbd',
  worker: defineWorker({
    name: 'martsplaza-admin',
    compatibilityDate: '2026-12-07',
    domains: ['admin-dev.martsplaza.com'],
    assets: {
      notFoundHandling: 'single-page-application',
    },
  }),
});
