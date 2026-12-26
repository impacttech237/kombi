// Contenu du questionnaire terrain Kombi — enquête de validation des douleurs de gestion
// et de pilotage par secteur d'activité. Voir docs/DECISIONS.md pour le contexte produit
// et docs/PLAN-cockpit-dirigeant.md pour la vision pilotage qui inspire la section D.

export type Condition = { champId: string; valeurs: string[] };

export type Champ =
  | { type: "choix_unique"; id: string; label: string; options: string[]; condition?: Condition }
  | { type: "choix_multiple"; id: string; label: string; options: string[]; max?: number; condition?: Condition }
  | { type: "echelle"; id: string; label: string; min: number; max: number; labelMin: string; labelMax: string }
  | { type: "texte_ouvert"; id: string; label: string; aide?: string; condition?: Condition }
  | { type: "texte_court"; id: string; label: string; placeholder?: string; condition?: Condition }
  | { type: "telephone"; id: string; label: string; condition?: Condition }
  | { type: "email"; id: string; label: string; condition?: Condition }
  | { type: "nombre"; id: string; label: string; unite: string; condition?: Condition }
  | { type: "message"; id: string; titre: string; corps: string };

export interface Section {
  id: string;
  titre: string;
  champs: Champ[];
}

export interface Secteur {
  id: string;
  label: string;
}

export const SECTEURS: Secteur[] = [
  { id: "commerce", label: "Commerce / boutique" },
  { id: "restauration", label: "Restauration / alimentation" },
  { id: "services_proximite", label: "Services de proximité (coiffure, beauté, pressing, atelier)" },
  { id: "artisanat", label: "Artisanat / production" },
  { id: "btp", label: "BTP / construction" },
  { id: "transport", label: "Transport" },
  { id: "sante", label: "Santé privée (pharmacie, clinique, cabinet)" },
  { id: "education", label: "Éducation / formation privée" },
  { id: "agriculture", label: "Agriculture / agrobusiness" },
  { id: "tech", label: "Technologie / services numériques / conseil" },
  { id: "immobilier", label: "Immobilier / location" },
  { id: "tourisme", label: "Tourisme / hôtellerie" },
];

// ---------------------------------------------------------------------------
// Identification du répondant (obligatoire, en premier)
// ---------------------------------------------------------------------------
const SECTION_IDENTITE_CONTACT: Section = {
  id: "identite_contact",
  titre: "Faisons connaissance",
  champs: [
    {
      type: "texte_court",
      id: "nom_repondant",
      label: "Votre nom",
      placeholder: "Ex : Jean Mballa",
    },
    {
      type: "texte_court",
      id: "nom_entreprise",
      label: "Le nom de votre entreprise",
      placeholder: "Ex : Boutique La Grâce",
    },
  ],
};

// ---------------------------------------------------------------------------
// A — Identité de l'entreprise
// ---------------------------------------------------------------------------
const SECTION_A: Section = {
  id: "identite",
  titre: "Votre entreprise, en bref",
  champs: [
    {
      type: "choix_unique",
      id: "anciennete",
      label: "Depuis combien de temps votre entreprise existe-t-elle ?",
      options: ["Moins d'1 an", "1 à 3 ans", "3 à 10 ans", "Plus de 10 ans"],
    },
    {
      type: "choix_unique",
      id: "taille_equipe",
      label: "En vous comptant vous-même, combien de personnes travaillent dans l'entreprise ?",
      options: ["Seul(e)", "2 à 5 personnes", "6 à 15 personnes", "Plus de 15 personnes"],
    },
    {
      type: "choix_unique",
      id: "enregistrement",
      label: "Votre entreprise est-elle officiellement enregistrée (immatriculée, NIU) ?",
      options: [
        "Oui, complètement en règle",
        "En cours de régularisation",
        "Pas encore, je fonctionne de manière informelle",
        "Je préfère ne pas répondre",
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// B — Argent, banque et Mobile Money
// ---------------------------------------------------------------------------
const SECTION_B: Section = {
  id: "argent_banque",
  titre: "Argent, banque et Mobile Money",
  champs: [
    {
      type: "choix_unique",
      id: "compte_bancaire_entreprise",
      label: "L'entreprise a-t-elle un compte bancaire à son propre nom ?",
      options: [
        "Oui, un compte au nom de l'entreprise",
        "Non, j'utilise mon compte personnel",
        "Non, aucun compte bancaire",
        "Je ne sais pas / ça dépend des périodes",
      ],
    },
    {
      type: "choix_unique",
      id: "momo_entreprise",
      label: "Et pour le Mobile Money, la situation est laquelle ?",
      options: [
        "Compte Mobile Money dédié à l'entreprise",
        "Mon compte Mobile Money personnel sert aussi pour l'entreprise",
        "Compte d'un employé/proche utilisé pour l'entreprise",
        "Pas de Mobile Money pour l'entreprise",
      ],
    },
    {
      type: "choix_multiple",
      id: "difficultes_banque",
      label: "Avez-vous déjà rencontré des difficultés avec une banque pour votre entreprise ?",
      options: [
        "Refus de prêt/financement",
        "Frais ou conditions peu clairs",
        "Lenteur des démarches",
        "Garanties exigées trop élevées",
        "Je ne comprends pas bien les services proposés",
        "Aucune difficulté particulière",
        "Je n'ai jamais eu affaire à une banque pour l'entreprise",
      ],
    },
    {
      type: "texte_ouvert",
      id: "recit_difficulte_banque",
      label: "Si vous avez déjà eu une difficulté avec une banque, racontez ce qui s'est passé.",
      condition: {
        champId: "difficultes_banque",
        valeurs: [
          "Refus de prêt/financement",
          "Frais ou conditions peu clairs",
          "Lenteur des démarches",
          "Garanties exigées trop élevées",
          "Je ne comprends pas bien les services proposés",
        ],
      },
    },
    {
      type: "choix_unique",
      id: "credit_bancaire",
      label: "Avez-vous déjà demandé un crédit ou un financement bancaire pour votre activité ?",
      options: [
        "Oui, obtenu",
        "Oui, refusé",
        "Oui, encore en attente",
        "Non, jamais demandé",
        "Non, je n'y crois pas / je préfère éviter",
      ],
    },
    {
      type: "choix_unique",
      id: "chiffre_affaires",
      label: "Environ, quel est le chiffre d'affaires mensuel de votre entreprise ?",
      options: [
        "Moins de 500 000 FCFA",
        "500 000 à 2 000 000 FCFA",
        "2 à 10 millions FCFA",
        "10 à 50 millions FCFA",
        "Plus de 50 millions FCFA",
        "Je préfère ne pas répondre",
      ],
    },
    {
      type: "choix_unique",
      id: "paiement_salaries",
      label: "Comment payez-vous vos salariés (si vous en avez) ?",
      options: [
        "Cash, en main propre",
        "Virement bancaire",
        "Mobile Money",
        "Ça dépend de l'employé",
        "Je n'ai pas de salarié",
      ],
    },
    {
      type: "choix_unique",
      id: "raison_paiement_cash",
      label: "Le paiement en cash de vos salariés, c'est plutôt...",
      options: [
        "Un choix de ma part",
        "Une contrainte — l'employé n'a pas de compte bancaire/Mobile Money",
        "Une habitude, jamais remise en question",
      ],
      condition: { champId: "paiement_salaries", valeurs: ["Cash, en main propre", "Ça dépend de l'employé"] },
    },
  ],
};

// ---------------------------------------------------------------------------
// C — Gestion quotidienne actuelle
// ---------------------------------------------------------------------------
const SECTION_C: Section = {
  id: "gestion_actuelle",
  titre: "Comment vous gérez votre activité aujourd'hui",
  champs: [
    {
      type: "choix_multiple",
      id: "suivi_actuel",
      label: "Comment suivez-vous vos ventes, votre stock et vos dépenses aujourd'hui ?",
      options: [
        "Cahier ou carnet papier",
        "Excel ou tableur",
        "Une application de gestion",
        "Je note dans ma tête / je ne note pas",
        "Quelqu'un d'autre s'en occupe pour moi",
      ],
    },
    {
      type: "choix_multiple",
      id: "taches_lourdes",
      label: "Parmi ces tâches, lesquelles vous prennent le plus de temps ou d'efforts ? (2 max)",
      max: 2,
      options: [
        "Suivre les ventes et encaisser",
        "Suivre le stock",
        "Suivre les clients qui doivent de l'argent",
        "Suivre ce que je dois à mes fournisseurs",
        "Faire des factures ou des devis",
        "Gérer l'équipe",
        "Suivre les commandes/prestations en cours",
        "La comptabilité et les déclarations fiscales",
        "Aucune de ces tâches ne me pose de difficulté",
      ],
    },
    {
      type: "choix_unique",
      id: "frequence_mise_a_jour",
      label: "À quelle fréquence mettez-vous vos ventes et votre stock à jour ?",
      options: ["Tous les jours", "Une fois par semaine", "Une fois par mois", "Rarement", "Jamais vraiment"],
    },
  ],
};

// ---------------------------------------------------------------------------
// D — Pilotage et prise de décision (cœur de la proposition de valeur Kombi)
// ---------------------------------------------------------------------------
const SECTION_D: Section = {
  id: "pilotage",
  titre: "Piloter votre entreprise et décider",
  champs: [
    {
      type: "choix_unique",
      id: "connaissance_resultat",
      label: "Si on vous demandait là, maintenant, combien votre entreprise a gagné ce mois-ci, vous pourriez répondre...",
      options: [
        "Exactement, en quelques secondes",
        "Une estimation assez précise",
        "Une vague idée",
        "Aucune idée, il faudrait que je calcule",
      ],
    },
    {
      type: "choix_unique",
      id: "connaissance_marges",
      label: "Connaissez-vous vos marges par produit ou service (ce qui vous rapporte vraiment vs ce qui vous coûte cher à vendre) ?",
      options: [
        "Oui, précisément pour chaque produit/service",
        "Oui, pour les principaux seulement",
        "Non, je vends sans trop savoir ce qui est le plus rentable",
      ],
    },
    {
      type: "choix_unique",
      id: "connaissance_creances",
      label: "Si on vous demandait là, maintenant, qui vous doit de l'argent et combien exactement, vous pourriez répondre...",
      options: [
        "Immédiatement, avec les montants exacts",
        "En cherchant un peu (cahier, mémoire, appels)",
        "Difficilement, je ne suis pas sûr de tout retrouver",
        "Non, je perds souvent le fil de qui me doit quoi",
      ],
    },
    {
      type: "choix_unique",
      id: "base_decision",
      label: "Quand vous prenez une décision importante (acheter du stock, embaucher, investir), vous vous basez surtout sur...",
      options: [
        "Des chiffres précis que je consulte",
        "Une estimation approximative de mes chiffres",
        "Mon instinct/expérience, sans regarder de chiffres",
        "Un mélange des deux",
      ],
    },
    {
      type: "choix_unique",
      id: "mauvaise_decision",
      label:
        "Vous est-il déjà arrivé de prendre une mauvaise décision (trop de stock, prix sous-évalué, embauche trop tôt...) par manque de vision claire de vos chiffres ?",
      options: [
        "Oui, plusieurs fois, et ça m'a coûté cher",
        "Oui, une fois ou deux",
        "Non, jamais",
        "Je ne saurais pas dire, je n'ai jamais eu de vision claire pour comparer",
      ],
    },
    {
      type: "texte_ouvert",
      id: "cout_manque_visibilite",
      label:
        "Si vous deviez estimer ce que ce manque de visibilité claire sur vos chiffres vous a coûté cette année (temps perdu, mauvaise décision, opportunité ratée, argent non recouvré), ce serait plutôt...",
    },
    {
      type: "texte_ouvert",
      id: "situation_recente",
      label: "Racontez une situation récente où le suivi de vos ventes, de votre stock ou de votre argent vous a posé problème.",
    },
    {
      type: "texte_ouvert",
      id: "probleme_principal",
      label: "LE problème de gestion qui vous fait perdre le plus de temps ou d'argent, ce serait lequel ?",
    },
    {
      type: "choix_multiple",
      id: "situations_frequentes",
      label: "Parmi ces situations, lesquelles vous arrivent régulièrement ?",
      options: [
        "Je ne sais pas exactement combien j'ai en caisse",
        "Je découvre une rupture de stock trop tard",
        "J'ai du mal à savoir qui me doit de l'argent",
        "J'ai du mal à savoir ce que je dois à mes fournisseurs",
        "Je perds ou j'égare des factures/reçus",
        "Je ne sais pas si mon activité est vraiment rentable",
        "Je fais des erreurs de calcul",
        "J'ai du mal à contrôler ce que fait chaque employé",
        "Je perds le fil des commandes/prestations en cours",
        "Aucune de ces situations",
      ],
    },
    {
      type: "echelle",
      id: "stress_administratif",
      label: "Sur une échelle de 1 à 5, à quel point la gestion administrative vous stresse-t-elle ?",
      min: 1,
      max: 5,
      labelMin: "Pas du tout",
      labelMax: "Énormément",
    },
  ],
};

// ---------------------------------------------------------------------------
// E — Fiscalité et comptabilité
// ---------------------------------------------------------------------------
const SECTION_E: Section = {
  id: "fiscalite",
  titre: "Votre rapport à la comptabilité et aux impôts",
  champs: [
    {
      type: "choix_unique",
      id: "responsable_compta",
      label: "Qui s'occupe de vos déclarations d'impôts et de votre comptabilité aujourd'hui ?",
      options: ["Moi-même", "Un comptable ou cabinet que je paie", "Un proche ou employé, sans formation", "Personne ne s'en occupe vraiment", "Je ne sais pas"],
    },
    {
      type: "choix_unique",
      id: "cout_compta",
      label: "Si vous payez quelqu'un pour ça, combien environ dépensez-vous par mois ?",
      options: ["Je ne paie personne", "Moins de 20 000 FCFA", "20 000 à 50 000 FCFA", "50 000 à 150 000 FCFA", "Plus de 150 000 FCFA", "Je préfère ne pas répondre"],
    },
  ],
};

// ---------------------------------------------------------------------------
// F — Bloc spécifique au secteur (3 questions fermées, dont un angle argent/paiement)
// ---------------------------------------------------------------------------
export const QUESTIONS_SECTEUR: Record<string, Champ[]> = {
  commerce: [
    {
      type: "choix_unique",
      id: "commerce_reappro",
      label: "Comment décidez-vous quand recommander un produit ?",
      options: ["Je vérifie visuellement le rayon/dépôt", "Je compte manuellement le stock", "Un cahier ou fichier me le dit", "J'attends la rupture pour m'en rendre compte"],
    },
    {
      type: "choix_unique",
      id: "commerce_demarque",
      label: "Arrivez-vous à savoir si des produits disparaissent sans avoir été vendus (vol, casse, erreur) ?",
      options: ["Oui, facilement", "Difficilement", "Non, jamais vraiment", "Je ne me suis jamais posé la question"],
    },
    {
      type: "choix_unique",
      id: "commerce_credit_client",
      label: "Vendez-vous à crédit à certains clients (ils paient plus tard) ?",
      options: ["Oui, souvent, et je suis bien organisé pour suivre ça", "Oui, souvent, mais je perds parfois le fil", "Rarement", "Jamais, toujours payé comptant"],
    },
  ],
  restauration: [
    {
      type: "choix_unique",
      id: "resto_gaspillage",
      label: "Vous arrive-t-il de jeter des ingrédients périmés ou en trop grande quantité ?",
      options: ["Souvent", "Parfois", "Rarement", "Jamais"],
    },
    {
      type: "choix_unique",
      id: "resto_couts_plat",
      label: "Savez-vous précisément combien vous coûte chaque plat à préparer ?",
      options: ["Oui, calcul précis", "Estimation approximative", "Non, je fixe le prix au feeling"],
    },
    {
      type: "choix_unique",
      id: "resto_cash_non_trace",
      label: "Une partie de vos recettes journalières (pourboires, extras) échappe-t-elle à tout suivi écrit ?",
      options: ["Oui, une part importante", "Oui, une petite part", "Non, tout est enregistré"],
    },
  ],
  services_proximite: [
    {
      type: "choix_unique",
      id: "proximite_rdv",
      label: "Comment gérez-vous les rendez-vous et le planning de vos clients ?",
      options: ["Cahier de rendez-vous", "WhatsApp/téléphone", "Application dédiée", "Pas de gestion formelle"],
    },
    {
      type: "choix_unique",
      id: "proximite_produits",
      label: "Suivez-vous la consommation de vos produits/fournitures (shampooing, produits chimiques, consommables) ?",
      options: ["Oui, précisément", "Approximativement", "Non, j'achète quand il en manque"],
    },
    {
      type: "choix_unique",
      id: "proximite_acomptes",
      label: "Quand un client verse un acompte pour une prestation, comment le suivez-vous ?",
      options: ["Enregistré systématiquement", "Noté de tête ou sur un bout de papier", "Je ne prends pas d'acompte"],
    },
  ],
  artisanat: [
    {
      type: "choix_unique",
      id: "artisanat_devis",
      label: "Comment calculez-vous le prix d'une pièce ou d'une commande sur mesure ?",
      options: ["Calcul détaillé (matière + temps + marge)", "Estimation au feeling", "Prix fixe peu importe la complexité", "Je ne sais pas toujours si je gagne de l'argent dessus"],
    },
    {
      type: "choix_unique",
      id: "artisanat_matiere",
      label: "Suivez-vous la matière première utilisée par commande ?",
      options: ["Oui, systématiquement", "Parfois", "Non"],
    },
    {
      type: "choix_unique",
      id: "artisanat_paiement_echelonne",
      label: "Vos commandes sont-elles payées en plusieurs fois (acompte puis solde à la livraison) ?",
      options: ["Oui, systématiquement", "Parfois", "Non, toujours payé en une fois"],
    },
  ],
  btp: [
    {
      type: "choix_unique",
      id: "btp_chantier",
      label: "Comment suivez-vous les dépenses d'un chantier par rapport au devis initial ?",
      options: ["Suivi détaillé au fil du chantier", "Comparaison seulement à la fin", "Pas de comparaison réelle", "Je découvre souvent un dépassement trop tard"],
    },
    {
      type: "choix_unique",
      id: "btp_paiements_echelonnes",
      label: "Vos chantiers sont-ils payés en plusieurs tranches (acompte, avancement, solde) ?",
      options: ["Oui, souvent", "Parfois", "Rarement", "Non, toujours paiement unique"],
    },
    {
      type: "choix_unique",
      id: "btp_retard_paiement_client",
      label: "Les clients qui vous doivent de l'argent sur un chantier, ça vous arrive...",
      options: ["Rarement, je suis payé dans les temps", "Souvent, et ça met ma trésorerie en difficulté", "Souvent, mais je gère sans trop de mal"],
    },
  ],
  transport: [
    {
      type: "choix_unique",
      id: "transport_entretien",
      label: "Comment suivez-vous l'entretien et les pannes de vos véhicules ?",
      options: ["Carnet d'entretien précis", "Je me souviens à peu près", "Pas de suivi, je répare quand ça casse"],
    },
    {
      type: "choix_unique",
      id: "transport_carburant",
      label: "Suivez-vous les dépenses de carburant par véhicule ou par trajet ?",
      options: ["Oui, précisément", "Approximativement", "Non"],
    },
    {
      type: "choix_unique",
      id: "transport_recette_cash",
      label: "Les recettes journalières de vos chauffeurs, comment les récupérez-vous ?",
      options: ["Remises et comptées chaque jour, avec reçu", "Remises mais pas toujours vérifiées", "Je fais confiance sans vraiment contrôler"],
    },
  ],
  sante: [
    {
      type: "choix_unique",
      id: "sante_peremption",
      label: "Comment gérez-vous les dates de péremption de vos produits/médicaments ?",
      options: ["Vérification régulière et systématique", "Vérification occasionnelle", "Je découvre les péremptions trop tard"],
    },
    {
      type: "choix_unique",
      id: "sante_reglementation",
      label: "La conformité réglementaire (traçabilité, agrément) vous prend-elle beaucoup de temps administratif ?",
      options: ["Oui, énormément", "Un peu", "Non, c'est simple pour moi"],
    },
    {
      type: "choix_unique",
      id: "sante_tiers_payant",
      label: "Une partie de vos patients passe-t-elle par une assurance/un tiers-payant plutôt qu'un paiement direct ?",
      options: ["Oui, une part importante, et c'est compliqué à suivre", "Oui, mais c'est bien géré", "Non, presque toujours paiement direct"],
    },
  ],
  education: [
    {
      type: "choix_unique",
      id: "education_paiements",
      label: "Comment suivez-vous les frais de scolarité/formation payés et en retard par famille/élève ?",
      options: ["Fichier ou logiciel dédié", "Cahier papier", "Je gère ça de mémoire", "Difficile de savoir qui est à jour"],
    },
    {
      type: "choix_unique",
      id: "education_relance",
      label: "Relancer les familles en retard de paiement, c'est pour vous...",
      options: ["Facile et systématique", "Fait, mais irrégulièrement", "Pénible, je le fais rarement", "Je ne relance presque jamais"],
    },
    {
      type: "choix_unique",
      id: "education_echelonnement",
      label: "Les frais sont-ils souvent payés en plusieurs tranches (trimestre, mensualité) ?",
      options: ["Oui, la majorité des familles", "Oui, certaines familles", "Non, paiement unique en début d'année"],
    },
  ],
  agriculture: [
    {
      type: "choix_unique",
      id: "agri_recolte",
      label: "Comment suivez-vous vos récoltes/production et leur vente ?",
      options: ["Suivi détaillé (quantités, dates, prix)", "Estimation approximative", "Pas de suivi formel"],
    },
    {
      type: "choix_unique",
      id: "agri_intrants",
      label: "Suivez-vous le coût des intrants (semences, engrais, main d'œuvre) par culture/cycle ?",
      options: ["Oui, précisément", "Approximativement", "Non"],
    },
    {
      type: "choix_unique",
      id: "agri_tresorerie_saisonniere",
      label: "Votre trésorerie varie beaucoup selon les saisons (grosses dépenses avant récolte, rentrées après) ?",
      options: ["Oui, énormément, et c'est difficile à gérer", "Oui, mais je m'organise bien", "Non, plutôt stable"],
    },
  ],
  tech: [
    {
      type: "choix_unique",
      id: "tech_abonnements",
      label: "Suivez-vous les abonnements récurrents de vos clients et leurs échéances de paiement ?",
      options: ["Oui, avec un outil dédié", "Suivi manuel (tableur)", "Pas de suivi structuré"],
    },
    {
      type: "choix_unique",
      id: "tech_projets",
      label: "Comment suivez-vous la rentabilité de chaque projet/mission client (temps passé vs facturé) ?",
      options: ["Suivi précis", "Estimation", "Je ne sais pas vraiment si un projet est rentable"],
    },
    {
      type: "choix_unique",
      id: "tech_delais_paiement",
      label: "Vos clients vous paient-ils dans les délais convenus ?",
      options: ["Oui, presque toujours", "Souvent en retard, ça me pose problème", "Souvent en retard, mais je gère"],
    },
  ],
  immobilier: [
    {
      type: "choix_unique",
      id: "immo_suivi_loyers",
      label: "Comment suivez-vous les loyers dus et payés par vos locataires ?",
      options: ["Fichier ou application dédiée", "Cahier papier", "Je gère de mémoire", "Difficile de savoir qui est à jour"],
    },
    {
      type: "choix_unique",
      id: "immo_mode_paiement_loyer",
      label: "Vos locataires paient-ils plutôt en cash ou par virement/Mobile Money ?",
      options: ["Presque toujours en cash", "Mélange des deux", "Presque toujours virement/Mobile Money"],
    },
    {
      type: "choix_unique",
      id: "immo_depot_garantie",
      label: "Les dépôts de garantie (caution) que vous encaissez, comment les suivez-vous ?",
      options: ["Séparés clairement, je sais toujours ce que je dois restituer", "Mélangés avec le reste de mes revenus", "Je ne prends pas de dépôt de garantie"],
    },
  ],
  tourisme: [
    {
      type: "choix_unique",
      id: "tourisme_saisonnalite",
      label: "Votre activité varie-t-elle beaucoup selon les saisons/périodes de l'année ?",
      options: ["Oui, énormément, difficile à anticiper", "Oui, mais je m'organise bien à l'avance", "Non, plutôt stable"],
    },
    {
      type: "choix_unique",
      id: "tourisme_reservations",
      label: "Comment suivez-vous vos réservations et les acomptes versés ?",
      options: ["Système/application dédiée", "Cahier ou tableur", "WhatsApp/mémoire", "Difficile de tout suivre"],
    },
    {
      type: "choix_unique",
      id: "tourisme_plateformes",
      label: "Passez-vous par des plateformes de réservation tierces (avec commission et délai de reversement) ?",
      options: ["Oui, une part importante de mes réservations", "Oui, une petite part", "Non, uniquement en direct"],
    },
  ],
};

// ---------------------------------------------------------------------------
// Pivot : message de valeur + intention de test (remplace la section prix à 3 cases)
// ---------------------------------------------------------------------------
const SECTION_PIVOT: Section = {
  id: "pivot",
  titre: "Ce qu'on est en train de construire",
  champs: [
    {
      type: "message",
      id: "message_valeur",
      titre: "Kombi",
      corps:
        "Tout ce que vous venez de nous raconter — ces clients qui vous doivent de l'argent et que vous n'arrivez plus à suivre, ces nuits où vous ne savez pas si vous gagnez vraiment votre vie, cette peur de vous tromper faute de chiffres clairs — on l'a entendu. C'est exactement pour ça qu'on construit Kombi : en un coup d'œil, vous savez qui vous doit quoi, quels produits vous font vraiment gagner de l'argent, et combien il vous reste réellement en poche. Plus besoin de deviner. Plus besoin de courir après vos chiffres. Kombi les a déjà pour vous.",
    },
    {
      type: "choix_unique",
      id: "interet_test",
      label: "Voulez-vous être parmi les premiers à essayer Kombi, gratuitement ?",
      options: ["Oui", "Non"],
    },
    {
      type: "texte_ouvert",
      id: "raison_non_test",
      label: "Qu'est-ce qui vous retient ?",
      condition: { champId: "interet_test", valeurs: ["Non"] },
    },
    {
      type: "telephone",
      id: "telephone_repondant",
      label: "Parfait — votre numéro de téléphone, pour vous envoyer le lien dès qu'il est prêt.",
      condition: { champId: "interet_test", valeurs: ["Oui"] },
    },
    {
      type: "email",
      id: "email_repondant",
      label: "Et votre email, pour le suivi.",
      condition: { champId: "interet_test", valeurs: ["Oui"] },
    },
  ],
};

// ---------------------------------------------------------------------------
// G — Téléphone et numérique
// ---------------------------------------------------------------------------
const SECTION_G: Section = {
  id: "numerique",
  titre: "Votre téléphone et vos habitudes numériques",
  champs: [
    {
      type: "choix_unique",
      id: "smartphone",
      label: "Quel type de téléphone utilisez-vous le plus pour votre activité ?",
      options: ["Smartphone (Android)", "iPhone", "Téléphone simple (sans internet)", "Je n'utilise pas de téléphone pour l'activité"],
    },
    {
      type: "choix_unique",
      id: "acces_internet",
      label: "Avez-vous un accès internet régulier là où vous travaillez ?",
      options: ["Oui, toujours", "Souvent, mais avec des coupures", "Rarement", "Jamais"],
    },
    {
      type: "choix_multiple",
      id: "outils_actuels",
      label: "Utilisez-vous déjà l'une de ces solutions pour votre activité ?",
      options: ["Mobile Money", "WhatsApp Business", "Une application bancaire", "Une application de gestion/comptabilité", "Aucune de ces solutions"],
    },
  ],
};

// ---------------------------------------------------------------------------
// H — Fonctionnalités désirées
// ---------------------------------------------------------------------------
const SECTION_H: Section = {
  id: "fonctionnalites",
  titre: "Ce qui compterait le plus pour vous",
  champs: [
    {
      type: "choix_multiple",
      id: "fonctions_utiles",
      label: "Parmi ces fonctions, lesquelles vous seraient utiles au quotidien ?",
      options: [
        "Encaisser une vente rapidement (avec reçu)",
        "Voir en un coup d'œil ma caisse, mon Mobile Money et ma banque réunis",
        "Suivre mon stock avec alerte avant rupture",
        "Créer des factures et devis professionnels",
        "Savoir qui me doit de l'argent et relancer facilement",
        "Suivre les commandes/prestations en cours par client",
        "Voir mes produits/services qui se vendent le mieux et lesquels sont les plus rentables",
        "Voir si mon activité gagne ou perd de l'argent, sans calcul",
        "Être aidé pour mes déclarations et obligations fiscales",
        "Rapprocher automatiquement mes relevés bancaires avec mes ventes",
        "Fonctionner même sans connexion internet",
      ],
    },
    {
      type: "texte_ouvert",
      id: "fonction_ideale",
      label: "Parmi toutes ces fonctions, laquelle vous ferait dire « ça, ça change ma vie » ?",
    },
  ],
};

// ---------------------------------------------------------------------------
// I — Prix (Van Westendorp — méthode indirecte, évite le biais du prix le plus bas)
// ---------------------------------------------------------------------------
const SECTION_I: Section = {
  id: "prix",
  titre: "Le prix, à votre façon",
  champs: [
    {
      type: "message",
      id: "message_prix",
      titre: "Une dernière chose",
      corps: "Ces 4 questions nous aident à fixer un prix juste — répondez avec le premier montant qui vous vient, en FCFA par mois.",
    },
    {
      type: "nombre",
      id: "prix_trop_cher",
      label: "À partir de quel prix mensuel cet outil vous semblerait-il trop cher pour l'envisager ?",
      unite: "FCFA/mois",
    },
    {
      type: "nombre",
      id: "prix_cher_acceptable",
      label: "À partir de quel prix mensuel le trouveriez-vous cher, mais pas au point de renoncer si vous êtes convaincu de sa valeur ?",
      unite: "FCFA/mois",
    },
    {
      type: "nombre",
      id: "prix_trop_bas",
      label: "En dessous de quel prix mensuel commenceriez-vous à douter de sa qualité/fiabilité (trop bon marché pour être sérieux) ?",
      unite: "FCFA/mois",
    },
    {
      type: "nombre",
      id: "prix_bonne_affaire",
      label: "Quel prix mensuel vous semblerait une bonne affaire, un prix normal pour ce que ça vous apporte ?",
      unite: "FCFA/mois",
    },
    {
      type: "choix_unique",
      id: "frein_principal",
      label: "Qu'est-ce qui vous ferait le plus hésiter à essayer un tel outil ?",
      options: [
        "Le prix",
        "La peur que ce soit compliqué à apprendre",
        "La peur de perdre mes données ou qu'on les utilise mal",
        "Le manque de temps pour m'y mettre",
        "Le manque de connexion internet fiable",
        "Je préfère mes habitudes actuelles",
        "Rien ne m'arrêterait si l'outil est bon",
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// J — Parole libre
// ---------------------------------------------------------------------------
const SECTION_J: Section = {
  id: "parole_libre",
  titre: "La parole est à vous",
  champs: [
    {
      type: "texte_ouvert",
      id: "demande_unique",
      label: "Si vous pouviez demander une seule chose à celui qui construit cet outil, ce serait quoi ?",
    },
    {
      type: "texte_ouvert",
      id: "carte_blanche",
      label: "Carte blanche : qu'est-ce qui vous énerve dans la gestion de votre entreprise et qu'on ne vous demande jamais ? Décrivez l'outil parfait.",
      aide: "Il n'y a pas de mauvaise réponse ici, lâchez-vous complètement.",
    },
  ],
};

export function sectionsCommunesAvantSecteur(): Section[] {
  return [SECTION_IDENTITE_CONTACT, SECTION_A, SECTION_B, SECTION_C, SECTION_D, SECTION_E];
}

export function sectionSecteur(secteurId: string): Section {
  return { id: "secteur", titre: "Votre métier, en détail", champs: QUESTIONS_SECTEUR[secteurId] ?? [] };
}

export function sectionsCommunesApresSecteur(): Section[] {
  return [SECTION_PIVOT, SECTION_G, SECTION_H, SECTION_I, SECTION_J];
}

export function questionnaireComplet(secteurId: string): Section[] {
  return [...sectionsCommunesAvantSecteur(), sectionSecteur(secteurId), ...sectionsCommunesApresSecteur()];
}
