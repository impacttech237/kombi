import { applyD1Migrations, env } from 'cloudflare:test';
import { afterEach, beforeEach, vi } from 'vitest';

// Applique les migrations D1 avant chaque fichier de test (sans effet si déjà passées).
await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);

// Horloge figée : les scénarios raisonnent en « ce mois-ci / le mois dernier » avec des dates en
// dur. Sans elle, la suite devient rouge toute seule dès que le mois change.
beforeEach(async () => {
  vi.setSystemTime(new Date('2026-09-04T10:00:00Z'));
  // Control plane vide avant chaque test (`plan` est une donnée de référence semée par migration).
  const { results } = await env.DB.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name NOT IN ('plan', 'd1_migrations')",
  ).all<{ name: string }>();
  await env.DB.batch([
    env.DB.prepare('PRAGMA defer_foreign_keys = ON'),
    ...results.map((t) => env.DB.prepare(`DELETE FROM "${t.name}"`)),
  ]);
});
afterEach(() => { vi.useRealTimers(); });
