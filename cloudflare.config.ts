export default {
  accountId: '8209d4194cbe49a2337a58d13b3ebf42',
  worker: {
    name: 'ilham-prediksibola',
    entrypoint: './worker.js',
    compatibilityDate: '2026-12-01',
    workersDev: true,
    assets: {
      htmlHandling: 'auto-trailing-slash',
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*'],
    },
    env: {
      ASSETS: { type: 'assets' },
    },
  },
};
