// Dashboard admin : connexion par mot de passe, tendances, répartitions, verbatims,
// export CSV. Vanilla HTML/CSS/JS embarqué, même logique que page.ts (pas de build front).

const SCRIPT = `
const CHAMPS_UNIQUES_A_ANALYSER = [
  { id: 'compte_bancaire_entreprise', label: "Compte bancaire au nom de l'entreprise" },
  { id: 'momo_entreprise', label: 'Mobile Money entreprise' },
  { id: 'chiffre_affaires', label: "Chiffre d'affaires mensuel" },
  { id: 'paiement_salaries', label: 'Paiement des salariés' },
  { id: 'connaissance_resultat', label: 'Connaissance du résultat du mois' },
  { id: 'connaissance_marges', label: 'Connaissance des marges' },
  { id: 'connaissance_creances', label: 'Connaissance des créances clients' },
  { id: 'base_decision', label: 'Base des décisions importantes' },
  { id: 'mauvaise_decision', label: 'Mauvaise décision par manque de visibilité' },
  { id: 'interet_test', label: 'Intérêt pour tester la solution' },
  { id: 'frein_principal', label: 'Frein principal' },
];

const CHAMPS_MULTIPLES_A_ANALYSER = [
  { id: 'difficultes_banque', label: 'Difficultés avec une banque' },
  { id: 'situations_frequentes', label: 'Situations fréquentes' },
  { id: 'taches_lourdes', label: 'Tâches les plus lourdes' },
  { id: 'fonctions_utiles', label: 'Fonctionnalités jugées utiles' },
];

const CHAMPS_OUVERTS_A_LISTER = [
  { id: 'probleme_principal', label: 'Le problème n°1' },
  { id: 'cout_manque_visibilite', label: 'Coût estimé du manque de visibilité' },
  { id: 'fonction_ideale', label: 'La fonction qui changerait la vie' },
  { id: 'demande_unique', label: 'Une seule chose à demander' },
  { id: 'carte_blanche', label: 'Carte blanche' },
];

const CHAMPS_PRIX = ['prix_trop_cher', 'prix_cher_acceptable', 'prix_trop_bas', 'prix_bonne_affaire'];

let donnees = [];
let filtreSecteur = 'tous';

async function api(chemin, options) {
  const res = await fetch(chemin, options);
  if (res.status === 401) { afficherLogin(); throw new Error('non authentifié'); }
  if (!res.ok) throw new Error('Erreur réseau');
  return res.json();
}

function afficherLogin(erreur) {
  document.getElementById('app').innerHTML = \`
    <div class="ecran-login">
      <div class="carte-login">
        <h1>Dashboard Kombi</h1>
        <p>Accès réservé — entrez le mot de passe.</p>
        \${erreur ? '<div class="erreur-login">Mot de passe incorrect.</div>' : ''}
        <input type="password" id="mdp" placeholder="Mot de passe" autofocus />
        <button id="btn-connexion" class="btn-primaire">Se connecter</button>
      </div>
    </div>
  \`;
  const connecter = async () => {
    const mdp = document.getElementById('mdp').value;
    const res = await fetch('/admin/api/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ motDePasse: mdp }),
    });
    if (res.ok) { chargerDashboard(); } else { afficherLogin(true); }
  };
  document.getElementById('btn-connexion').onclick = connecter;
  document.getElementById('mdp').addEventListener('keydown', e => { if (e.key === 'Enter') connecter(); });
}

function compterValeurs(liste, champId, estMultiple) {
  const compte = {};
  liste.forEach(r => {
    if (champId === '__secteur__') {
      compte[r.secteur] = (compte[r.secteur] || 0) + 1;
      return;
    }
    const v = r.reponses[champId];
    if (v === undefined || v === null || v === '') return;
    const valeurs = estMultiple ? (Array.isArray(v) ? v : [v]) : [v];
    valeurs.forEach(val => { compte[val] = (compte[val] || 0) + 1; });
  });
  return Object.entries(compte).sort((a, b) => b[1] - a[1]);
}

function barreHTML(label, valeur, max, total) {
  const pct = max > 0 ? Math.round((valeur / max) * 100) : 0;
  const partPct = total > 0 ? Math.round((valeur / total) * 100) : 0;
  return \`
    <div class="ligne-barre">
      <div class="ligne-barre-label">\${label}</div>
      <div class="ligne-barre-piste"><div class="ligne-barre-remplissage" style="width:\${pct}%"></div></div>
      <div class="ligne-barre-valeur">\${valeur} <span>(\${partPct}%)</span></div>
    </div>\`;
}

function blocRepartition(titre, entries, total) {
  if (entries.length === 0) return '';
  const max = Math.max(...entries.map(e => e[1]));
  return \`
    <div class="bloc">
      <h3>\${titre}</h3>
      \${entries.map(([label, valeur]) => barreHTML(label, valeur, max, total)).join('')}
    </div>\`;
}

function mediane(nombres) {
  if (nombres.length === 0) return null;
  const tries = [...nombres].sort((a, b) => a - b);
  const m = Math.floor(tries.length / 2);
  return tries.length % 2 === 0 ? Math.round((tries[m - 1] + tries[m]) / 2) : tries[m];
}

function moyenne(nombres) {
  if (nombres.length === 0) return null;
  return Math.round(nombres.reduce((a, b) => a + b, 0) / nombres.length);
}

function formatFCFA(n) {
  if (n === null || n === undefined) return '—';
  return n.toLocaleString('fr-FR') + ' FCFA';
}

function blocPrix(liste) {
  const stats = CHAMPS_PRIX.map(id => {
    const nombres = liste.map(r => r.reponses[id]).filter(v => typeof v === 'number' && !Number.isNaN(v));
    return { id, moyenne: moyenne(nombres), mediane: mediane(nombres), n: nombres.length };
  });
  const labels = {
    prix_trop_cher: 'Trop cher (renoncerait)',
    prix_cher_acceptable: 'Cher mais acceptable',
    prix_trop_bas: 'Trop bas (doute qualité)',
    prix_bonne_affaire: 'Bonne affaire',
  };
  return \`
    <div class="bloc">
      <h3>Sensibilité au prix (méthode Van Westendorp)</h3>
      <div class="grille-prix">
        \${stats.map(s => \`
          <div class="carte-prix">
            <div class="carte-prix-label">\${labels[s.id]}</div>
            <div class="carte-prix-valeur">\${formatFCFA(s.moyenne)}</div>
            <div class="carte-prix-sous">médiane \${formatFCFA(s.mediane)} · \${s.n} réponses</div>
          </div>\`).join('')}
      </div>
    </div>\`;
}

function blocTendance(liste) {
  const parJour = {};
  liste.forEach(r => {
    const jour = (r.created_at || '').slice(0, 10);
    if (!jour) return;
    parJour[jour] = (parJour[jour] || 0) + 1;
  });
  const entries = Object.entries(parJour).sort((a, b) => a[0].localeCompare(b[0])).slice(-21);
  if (entries.length === 0) return '<div class="bloc"><h3>Tendance</h3><p class="vide">Pas encore de données.</p></div>';
  const max = Math.max(...entries.map(e => e[1]));
  return \`
    <div class="bloc">
      <h3>Réponses par jour (21 derniers jours actifs)</h3>
      <div class="tendance">
        \${entries.map(([jour, n]) => \`
          <div class="tendance-colonne" title="\${jour} : \${n}">
            <div class="tendance-barre" style="height:\${Math.max(4, Math.round((n / max) * 100))}%"></div>
            <div class="tendance-jour">\${jour.slice(5)}</div>
          </div>\`).join('')}
      </div>
    </div>\`;
}

function blocVerbatims(liste) {
  return CHAMPS_OUVERTS_A_LISTER.map(champ => {
    const reponses = liste
      .map(r => ({ texte: r.reponses[champ.id], secteur: r.secteur, entreprise: r.nom_entreprise }))
      .filter(r => typeof r.texte === 'string' && r.texte.trim().length > 0)
      .slice(-12)
      .reverse();
    if (reponses.length === 0) return '';
    return \`
      <div class="bloc">
        <h3>\${champ.label} <span class="compteur-bloc">(\${reponses.length})</span></h3>
        <div class="verbatims">
          \${reponses.map(r => \`<div class="verbatim"><div class="verbatim-meta">\${r.entreprise || 'Sans nom'} · \${r.secteur}</div><div class="verbatim-texte">\${r.texte}</div></div>\`).join('')}
        </div>
      </div>\`;
  }).join('');
}

function tableauBrut(liste) {
  const lignes = [...liste].reverse().slice(0, 100);
  return \`
    <div class="bloc">
      <h3>Réponses individuelles <span class="compteur-bloc">(\${liste.length} au total, 100 plus récentes affichées)</span></h3>
      <div class="table-scroll">
        <table>
          <thead><tr><th>Date</th><th>Secteur</th><th>Entreprise</th><th>Répondant</th><th>Téléphone</th><th>Email</th><th>Durée</th><th>Veut tester</th></tr></thead>
          <tbody>
            \${lignes.map(r => \`
              <tr>
                <td>\${(r.created_at || '').slice(0, 16).replace('T', ' ')}</td>
                <td>\${r.secteur}</td>
                <td>\${r.nom_entreprise || '—'}</td>
                <td>\${r.nom_repondant || '—'}</td>
                <td>\${r.telephone_repondant || '—'}</td>
                <td>\${r.email_repondant || '—'}</td>
                <td>\${r.duree_secondes ? Math.round(r.duree_secondes / 60) + ' min' : '—'}</td>
                <td>\${r.reponses.interet_test || '—'}</td>
              </tr>\`).join('')}
          </tbody>
        </table>
      </div>
    </div>\`;
}

function rendreDashboard() {
  const liste = filtreSecteur === 'tous' ? donnees : donnees.filter(r => r.secteur === filtreSecteur);
  const total = liste.length;
  const dureeMoyenne = moyenne(liste.map(r => r.duree_secondes).filter(v => typeof v === 'number'));
  const veulentTester = liste.filter(r => (r.reponses.interet_test || '').startsWith('Oui')).length;

  const secteursDisponibles = [...new Set(donnees.map(r => r.secteur))].sort();
  const parSecteur = compterValeurs(donnees, '__secteur__', false);

  const app = document.getElementById('app');
  app.innerHTML = \`
    <div class="entete">
      <div class="entete-titre">Dashboard Kombi</div>
      <div class="entete-actions">
        <select id="filtre-secteur">
          <option value="tous">Tous les secteurs</option>
          \${secteursDisponibles.map(s => \`<option value="\${s}"\${filtreSecteur === s ? ' selected' : ''}>\${s}</option>\`).join('')}
        </select>
        <a class="btn-secondaire" href="/admin/api/export.csv" target="_blank">Exporter en CSV</a>
        <button class="btn-secondaire" id="btn-deconnexion">Déconnexion</button>
      </div>
    </div>

    <div class="cartes-resume">
      <div class="carte-resume"><div class="carte-resume-valeur">\${total}</div><div class="carte-resume-label">Réponses</div></div>
      <div class="carte-resume"><div class="carte-resume-valeur">\${dureeMoyenne ? Math.round(dureeMoyenne / 60) + ' min' : '—'}</div><div class="carte-resume-label">Durée moyenne</div></div>
      <div class="carte-resume"><div class="carte-resume-valeur">\${total ? Math.round((veulentTester / total) * 100) + '%' : '—'}</div><div class="carte-resume-label">Veulent tester</div></div>
      <div class="carte-resume"><div class="carte-resume-valeur">\${secteursDisponibles.length}</div><div class="carte-resume-label">Secteurs représentés</div></div>
    </div>

    \${blocTendance(liste)}
    \${filtreSecteur === 'tous' ? blocRepartition('Réponses par secteur', parSecteur, donnees.length) : ''}
    \${blocPrix(liste)}
    \${CHAMPS_UNIQUES_A_ANALYSER.map(c => blocRepartition(c.label, compterValeurs(liste, c.id, false), total)).join('')}
    \${CHAMPS_MULTIPLES_A_ANALYSER.map(c => blocRepartition(c.label, compterValeurs(liste, c.id, true), total)).join('')}
    \${blocVerbatims(liste)}
    \${tableauBrut(liste)}
  \`;

  document.getElementById('filtre-secteur').onchange = (e) => { filtreSecteur = e.target.value; rendreDashboard(); };
  document.getElementById('btn-deconnexion').onclick = async () => {
    await fetch('/admin/api/logout', { method: 'POST' });
    afficherLogin();
  };
}

async function chargerDashboard() {
  document.getElementById('app').innerHTML = '<div class="chargement">Chargement des données...</div>';
  try {
    donnees = await api('/admin/api/donnees');
    rendreDashboard();
  } catch (e) { /* afficherLogin déjà appelé si 401 */ }
}

chargerDashboard();
`;

export const ADMIN_PAGE_HTML = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Dashboard Kombi — Enquête</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet">
<style>
  :root {
    --emeraude: #10B981; --emeraude-fonce: #0a8a63; --emeraude-clair: #d1fae5;
    --fond: #f5f6f5; --carte: #ffffff; --gris-groupe: #f4f5f3;
    --texte: #16231f; --texte-doux: #667169; --bordure: #e7ebe8; --danger: #dc2626;
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--fond); color: var(--texte); font-family: 'DM Sans', system-ui, sans-serif; }
  h1, h3 { font-family: 'Space Grotesk', system-ui, sans-serif; font-weight: 700; margin: 0; }
  #app { max-width: 1080px; margin: 0 auto; padding: 20px 16px 60px; }

  .ecran-login { min-height: 100vh; display: flex; align-items: center; justify-content: center; }
  .carte-login { background: var(--carte); border-radius: 20px; padding: 32px; width: 320px; box-shadow: 0 10px 30px rgba(0,0,0,.06); text-align: center; }
  .carte-login h1 { font-size: 22px; margin-bottom: 8px; }
  .carte-login p { color: var(--texte-doux); font-size: 14px; margin: 0 0 18px; }
  .carte-login input { width: 100%; border: 1px solid var(--bordure); border-radius: 12px; padding: 12px 14px; font-size: 14.5px; margin-bottom: 12px; }
  .erreur-login { color: var(--danger); font-size: 13px; margin-bottom: 10px; }

  .entete { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 20px; }
  .entete-titre { font-family: 'Space Grotesk', system-ui, sans-serif; font-weight: 700; font-size: 22px; }
  .entete-actions { display: flex; gap: 8px; align-items: center; }
  select { border: 1px solid var(--bordure); border-radius: 10px; padding: 9px 10px; font-family: inherit; font-size: 13.5px; background: white; }

  button, .btn-primaire, .btn-secondaire { font-family: inherit; border-radius: 10px; border: none; cursor: pointer; font-weight: 600; font-size: 13.5px; padding: 9px 14px; text-decoration: none; display: inline-block; }
  .btn-primaire { background: var(--emeraude); color: white; width: 100%; padding: 12px; font-size: 14.5px; }
  .btn-primaire:hover { background: var(--emeraude-fonce); }
  .btn-secondaire { background: var(--carte); color: var(--texte); border: 1px solid var(--bordure); }
  .btn-secondaire:hover { border-color: var(--emeraude); }

  .cartes-resume { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; margin-bottom: 20px; }
  .carte-resume { background: var(--carte); border-radius: 16px; padding: 16px; text-align: center; box-shadow: 0 1px 2px rgba(0,0,0,.03); }
  .carte-resume-valeur { font-family: 'Space Grotesk', system-ui, sans-serif; font-size: 26px; font-weight: 700; color: var(--emeraude-fonce); }
  .carte-resume-label { font-size: 12.5px; color: var(--texte-doux); margin-top: 4px; }

  .bloc { background: var(--carte); border-radius: 18px; padding: 20px; margin-bottom: 16px; box-shadow: 0 1px 2px rgba(0,0,0,.03); }
  .bloc h3 { font-size: 15.5px; margin-bottom: 14px; }
  .compteur-bloc { font-weight: 400; color: var(--texte-doux); font-size: 13px; }
  .vide { color: var(--texte-doux); font-size: 13.5px; }

  .ligne-barre { display: grid; grid-template-columns: 220px 1fr 90px; align-items: center; gap: 10px; margin-bottom: 8px; font-size: 13.5px; }
  .ligne-barre-label { color: var(--texte); }
  .ligne-barre-piste { height: 10px; background: var(--gris-groupe); border-radius: 5px; overflow: hidden; }
  .ligne-barre-remplissage { height: 100%; background: var(--emeraude); }
  .ligne-barre-valeur { text-align: right; color: var(--texte-doux); font-variant-numeric: tabular-nums; }
  .ligne-barre-valeur span { font-size: 11.5px; }

  .grille-prix { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; }
  .carte-prix { background: var(--gris-groupe); border-radius: 14px; padding: 14px; }
  .carte-prix-label { font-size: 12.5px; color: var(--texte-doux); margin-bottom: 6px; }
  .carte-prix-valeur { font-family: 'Space Grotesk', system-ui, sans-serif; font-weight: 700; font-size: 18px; color: var(--emeraude-fonce); }
  .carte-prix-sous { font-size: 11.5px; color: var(--texte-doux); margin-top: 4px; }

  .tendance { display: flex; align-items: flex-end; gap: 6px; height: 120px; }
  .tendance-colonne { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; }
  .tendance-barre { width: 100%; max-width: 20px; background: var(--emeraude); border-radius: 4px 4px 0 0; }
  .tendance-jour { font-size: 9.5px; color: var(--texte-doux); margin-top: 6px; writing-mode: vertical-rl; transform: rotate(180deg); height: 34px; }

  .verbatims { display: flex; flex-direction: column; gap: 10px; }
  .verbatim { background: var(--gris-groupe); border-radius: 12px; padding: 12px 14px; }
  .verbatim-meta { font-size: 11.5px; color: var(--texte-doux); margin-bottom: 4px; text-transform: uppercase; letter-spacing: .02em; }
  .verbatim-texte { font-size: 14px; line-height: 1.5; }

  .table-scroll { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; font-size: 13px; }
  th, td { text-align: left; padding: 9px 10px; border-bottom: 1px solid var(--bordure); white-space: nowrap; }
  th { color: var(--texte-doux); font-weight: 600; font-size: 12px; }

  .chargement { text-align: center; padding: 80px 10px; color: var(--texte-doux); }
</style>
</head>
<body>
<div id="app"></div>
<script>
${SCRIPT}
</script>
</body>
</html>`;
