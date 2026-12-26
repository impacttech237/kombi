import { Hono } from "hono";
import { SECTEURS, questionnaireComplet } from "./questions";
import { PAGE_HTML } from "./page";
import { ADMIN_PAGE_HTML } from "./adminPage";
import { creerCookieSession, cookieDeconnexion, sessionValide } from "./auth";

export interface Env {
  DB: D1Database;
  ADMIN_PASSWORD: string;
}

interface LigneReponse {
  id: string;
  secteur: string;
  reponses_json: string;
  duree_secondes: number | null;
  accepte_recontact: number;
  contact: string | null;
  nom_repondant: string | null;
  telephone_repondant: string | null;
  email_repondant: string | null;
  nom_entreprise: string | null;
  created_at: string;
}

const app = new Hono<{ Bindings: Env }>();

app.get("/", (c) => c.html(PAGE_HTML));

app.get("/api/secteurs", (c) => c.json(SECTEURS));

app.get("/api/questionnaire/:secteurId", (c) => {
  const secteurId = c.req.param("secteurId");
  if (!SECTEURS.some((s) => s.id === secteurId)) {
    return c.json({ erreur: "Secteur inconnu" }, 404);
  }
  return c.json(questionnaireComplet(secteurId));
});

app.post("/api/reponses", async (c) => {
  const body = await c.req.json<{
    secteur?: string;
    reponses?: Record<string, unknown>;
    dureeSecondes?: number;
    accepteRecontact?: boolean;
    contact?: string;
  }>();

  if (!body.secteur || !SECTEURS.some((s) => s.id === body.secteur) || !body.reponses) {
    return c.json({ erreur: "Requête invalide" }, 400);
  }

  const id = crypto.randomUUID();
  const r = body.reponses as Record<string, unknown>;
  await c.env.DB.prepare(
    `INSERT INTO reponse (id, secteur, reponses_json, duree_secondes, accepte_recontact, contact, nom_repondant, telephone_repondant, email_repondant, nom_entreprise)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      body.secteur,
      JSON.stringify(body.reponses),
      body.dureeSecondes ?? null,
      body.accepteRecontact ? 1 : 0,
      body.contact ?? null,
      (r.nom_repondant as string) ?? null,
      (r.telephone_repondant as string) ?? null,
      (r.email_repondant as string) ?? null,
      (r.nom_entreprise as string) ?? null
    )
    .run();

  return c.json({ id, ok: true });
});

// -----------------------------------------------------------------------
// Dashboard admin (protégé par mot de passe — données personnelles dedans)
// -----------------------------------------------------------------------

app.get("/admin", (c) => c.html(ADMIN_PAGE_HTML));

app.post("/admin/api/login", async (c) => {
  const body = await c.req.json<{ motDePasse?: string }>();
  if (!body.motDePasse || body.motDePasse !== c.env.ADMIN_PASSWORD) {
    return c.json({ erreur: "Mot de passe incorrect" }, 401);
  }
  const cookie = await creerCookieSession(c.env.ADMIN_PASSWORD);
  c.header("Set-Cookie", cookie);
  return c.json({ ok: true });
});

app.post("/admin/api/logout", (c) => {
  c.header("Set-Cookie", cookieDeconnexion());
  return c.json({ ok: true });
});

async function verifierAuthAdmin(c: { req: { header: (n: string) => string | undefined }; env: Env }): Promise<boolean> {
  return sessionValide(c.req.header("Cookie"), c.env.ADMIN_PASSWORD);
}

app.get("/admin/api/donnees", async (c) => {
  if (!(await verifierAuthAdmin(c))) return c.json({ erreur: "Non authentifié" }, 401);

  const { results } = await c.env.DB.prepare(
    `SELECT id, secteur, reponses_json, duree_secondes, accepte_recontact, contact, nom_repondant, telephone_repondant, email_repondant, nom_entreprise, created_at
     FROM reponse ORDER BY created_at ASC`
  ).all<LigneReponse>();

  const donnees = results.map((ligne) => ({
    id: ligne.id,
    secteur: ligne.secteur,
    reponses: JSON.parse(ligne.reponses_json),
    duree_secondes: ligne.duree_secondes,
    accepte_recontact: !!ligne.accepte_recontact,
    nom_repondant: ligne.nom_repondant,
    telephone_repondant: ligne.telephone_repondant,
    email_repondant: ligne.email_repondant,
    nom_entreprise: ligne.nom_entreprise,
    created_at: ligne.created_at,
  }));

  return c.json(donnees);
});

function echapperCSV(valeur: unknown): string {
  if (valeur === null || valeur === undefined) return "";
  const texte = Array.isArray(valeur) ? valeur.join("; ") : String(valeur);
  if (/[",\n;]/.test(texte)) return `"${texte.replace(/"/g, '""')}"`;
  return texte;
}

app.get("/admin/api/export.csv", async (c) => {
  if (!(await verifierAuthAdmin(c))) return c.json({ erreur: "Non authentifié" }, 401);

  const { results } = await c.env.DB.prepare(
    `SELECT id, secteur, reponses_json, duree_secondes, accepte_recontact, nom_repondant, telephone_repondant, email_repondant, nom_entreprise, created_at
     FROM reponse ORDER BY created_at ASC`
  ).all<LigneReponse>();

  const lignes = results.map((l) => ({ ...l, reponses: JSON.parse(l.reponses_json) as Record<string, unknown> }));

  const colonnesQuestions = new Set<string>();
  lignes.forEach((l) => Object.keys(l.reponses).forEach((k) => colonnesQuestions.add(k)));
  const colonnesTriees = [...colonnesQuestions].sort();

  const entetes = [
    "id",
    "date",
    "secteur",
    "nom_entreprise",
    "nom_repondant",
    "telephone_repondant",
    "email_repondant",
    "duree_secondes",
    "accepte_recontact",
    ...colonnesTriees,
  ];

  const lignesCSV = [entetes.join(",")];
  for (const l of lignes) {
    const valeurs = [
      l.id,
      l.created_at,
      l.secteur,
      l.nom_entreprise,
      l.nom_repondant,
      l.telephone_repondant,
      l.email_repondant,
      l.duree_secondes,
      l.accepte_recontact ? "oui" : "non",
      ...colonnesTriees.map((col) => l.reponses[col]),
    ];
    lignesCSV.push(valeurs.map(echapperCSV).join(","));
  }

  const csv = "﻿" + lignesCSV.join("\n");
  return c.body(csv, 200, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="kombi-enquete-${new Date().toISOString().slice(0, 10)}.csv"`,
  });
});

export default app;
