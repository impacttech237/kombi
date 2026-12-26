import { Hono } from 'hono';
import { peut, type Permission } from '@kombi/shared';
import { stubEntreprise, regimeFiscalDe, type AppEnv } from '../types.js';

export const notifications = new Hono<AppEnv>();

/** Cloche in-app : factures en retard/à échéance proche, stock bas/rupture, échéance IGS. */
notifications.get('/', async (c) => {
  const entrepriseId = c.get('entrepriseId');
  const regimeFiscal = await regimeFiscalDe(c.env, entrepriseId);
  const liste = await stubEntreprise(c.env, entrepriseId).notificationsActives(regimeFiscal);
  // Chacun ne reçoit que ce que son rôle lui permet déjà de consulter.
  const requis: Record<string, Permission> = { facture: 'facture:read', stock: 'stock:read', fiscal: 'compta:read', charge: 'depense:read' };
  return c.json({ notifications: liste.filter((n) => !requis[n.type] || peut(c.get('role'), requis[n.type]!)) });
});
