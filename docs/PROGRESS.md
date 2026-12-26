# Kombi — Suivi d'avancement

> Mis à jour au fil du développement. Une case cochée = fait **et vérifié** (tests/typecheck/migration).

## Légende
- ✅ fait et vérifié · 🚧 en cours · ⬜ à faire

## Socle
| État | Élément | Vérification |
|---|---|---|
| ✅ | Monorepo pnpm + Turborepo | `pnpm build` |
| ✅ | Package `@kombi/shared` (enums, money, modules) | typecheck |
| ✅ | Source de vérité réglementaire `docs/reference/` (8 fiches, citées) | revue |
| ✅ | Moteur `@kombi/fiscal` (IGS, régimes, TVA, IS) | 39 tests |
| ✅ | Moteur `@kombi/comptable` (écritures partie double + CMP) | 8 tests |
| ✅ | Config modulaire par secteur (registre + presets + gating) | 5 tests |
| ✅ | Schéma D1 complet + triggers d'intégrité (débit=crédit) | migrations 0001+0002 appliquées, trigger prouvé |
| ✅ | Squelette API Hono + middleware tenant + requireModule | typecheck |
| ✅ | Service onboarding sectoriel (`planCreationEntreprise`) | typecheck |
| ✅ | PWA shell + file de mutations offline (Dexie) + synchro idempotente | typecheck |

| ✅ | Auth better-auth (D1) + isolation multi-entreprises (backend) | 9 tests intégration (workerd) |

**Total tests : 64 verts** (shared 8, fiscal 39, comptable 8, api 9).

## Modules de gestion (à implémenter)
| État | Étape | Description |
|---|---|---|
| ✅ | 1 | Auth better-auth + multi-entreprises + onboarding sectoriel (front + back) |
| ✅ | 2 | Tiers (clients) — création inline dans la facturation |
| ✅ | 3 | Ventes & caisse → reçu + écriture auto |
| ✅ | 4 | Stock (gated) : produits, appro CMP, alertes, sortie auto à la vente + COGS |
| ✅ | 5 | Facturation/devis : numérotation `NOM-FAC-2026-0001`, PDF DGI, WhatsApp |
| ✅ | 6 | Commandes/missions : statuts, libellé sectoriel |
| ✅ | 7 | Offline-first caisse : file Dexie + synchro idempotente + démarrage hors-ligne |
| ✅ | 8 | Comptabilité : compte de résultat + bilan équilibré, auto depuis le grand livre |

**🎉 MVP fonctionnel — les 8 étapes livrées et vérifiées. 75 tests verts.**

## Refonte 2 (2026-12, branche `refonte/kombi-2`)
| État | Élément |
|---|---|
| ✅ | Serveur : brouillons, avances, avoirs remboursés, trésorerie complète, journée de caisse, réassort, recherche, exports, partage signé |
| ✅ | Site refait : navigation unique, Ctrl K, thème sombre, hors-ligne par personne, tous les écrans essayés dans un navigateur |
| ✅ | Assistant : fiches à valider, montants contrôlés, questions courantes calculées (D23) |
| ✅ | Application native `apps/mobile` : 20 écrans, essayée contre un serveur local (vente, hors-ligne, facture, stock, dépense, transfert, commande, rôle caissier) |
| ⬜ | Application essayée sur un vrai téléphone : appareil photo, empreinte, partage de fichiers |
| ⬜ | Application iPhone : attend le compte Apple Developer |
| ⬜ | Google Play : attend le compte Play Console |
| ✅ | Serveur et site en ligne le 2026-12-26 (migration D1 0009 appliquée avant) ; retour arrière possible vers la version Worker `2ef27de7` |

Notes ci-dessous antérieures à la refonte.

## Infra / déploiement
| État | Élément |
|---|---|
| ✅ | Ressources Cloudflare créées (D1 `kombi-db`, R2 `kombi-documents`, DO) |
| ✅ | Dépôt GitHub `impacttech237/kombi` |
| ✅ | **EN LIGNE : https://kombi-api.impacttech237.workers.dev** (API + PWA même origine + DO) |
| ✅ | Parcours prod vérifié : inscription → entreprise → vente → CA |
| ⬜ | CI GitHub Actions (test + deploy) ; domaine personnalisé ; NIU/icônes PWA

## Agent IA (Kombi Assistant)
| État | Phase | Description |
|---|---|---|
| ✅ | 1 | KombiAgent (Think DO) + chat frontend flottant |
| ✅ | 2 | Outils d'action (write) + contexte utilisateur |
| ✅ | 3 | Outils de lecture avancés (alertes, prévisions, seuil de rentabilité) |
| ✅ | 4 | Outils d'écriture avancés (factures, émission, paiements, stock) |
| ✅ | 5 | Rappels programmés (alarm DO) + panneau rappels UI |
| ✅ | 6 | 14 outils avancés (commandes, dettes, rapports, marges, audit) |
| ✅ | 7 | Lien PDF facture + suggestions business + liens cliquables dans le chat |
| ⬜ | 8 | WhatsApp Business API (envoi factures, rappels) |
| ⬜ | 9 | MCP (Model Context Protocol) pour intégrations tierces |

## Enquête terrain (validation des douleurs)
| État | Élément |
|---|---|
| ✅ | App `apps/enquete` : questionnaire codé (12 secteurs), pas de Google Form |
| ✅ | Base D1 dédiée `kombi-enquete-db` (séparée de kombi-db — données de recherche ≠ produit) |
| ✅ | Identification obligatoire (nom, téléphone, entreprise) + validation bloquante par étape |
| ✅ | Indices choix unique/multiple, transitions animées, écrans interstitiels, confettis en fin |
| ✅ | **EN LIGNE : https://kombi-enquete.impacttech237.workers.dev** |
| ✅ | Dashboard admin protégé par mot de passe : `/admin` — tendances, répartitions, verbatims, export CSV |
| ⬜ | Dépouillement des premières réponses (analyse par secteur, croisement douleur × fonctionnalité) |

## Hors périmètre (rappel)
Paie/CNPS (pas de schéma RH complexe), OCR, scoring, connecteur DGI,
mobile money comme moyen d'encaissement de l'abonnement.
