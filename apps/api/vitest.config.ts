import { defineWorkersConfig, readD1Migrations } from '@cloudflare/vitest-pool-workers/config';

// Tests d'intégration exécutés DANS workerd, avec une vraie D1 (miniflare) migrée.
export default defineWorkersConfig(async () => {
  const migrations = await readD1Migrations('./migrations');
  return {
    test: {
      fileParallelism: false,
      // Un premier appel démarre workerd + D1 + DO : 5 s ne suffisent pas sur une machine chargée.
      testTimeout: 30_000,
      hookTimeout: 30_000,
      setupFiles: ['./test/apply-migrations.ts'],
      poolOptions: {
        workers: {
          // Un seul runtime par lot : sans ça, un processus workerd PAR FICHIER (46) saturait la mémoire.
          singleWorker: true,
          // L'isolation native échoue dès qu'un DO lève une erreur métier (« Isolated storage failed ») ;
          // test/apply-migrations.ts vide le control plane avant chaque test, et chaque test crée ses entreprises.
          isolatedStorage: false,
          // L'IA (seul lien distant) demande une connexion Cloudflare : absente en CI, et aucun test ne doit l'appeler.
          remoteBindings: false,
          wrangler: { configPath: './wrangler.toml' },
          miniflare: {
            bindings: {
              TEST_MIGRATIONS: migrations,
              BETTER_AUTH_SECRET: 'test-secret-kombi-0123456789abcdef',
              BETTER_AUTH_URL: 'http://localhost',
            },
          },
        },
      },
    },
  };
});
