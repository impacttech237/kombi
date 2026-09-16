// Page unique : accueil, choix du secteur, questionnaire en étapes, remerciement.
// Vanilla HTML/CSS/JS embarqué (pas de build front nécessaire pour ce micro-outil de recherche).
// Palette et typographie alignées sur l'identité visuelle Kombi (Space Grotesk + DM Sans, émeraude #10B981).

const SCRIPT = `
const app = document.getElementById('app');
const CLE_STOCKAGE = 'kombi_enquete_reponses_v1';

let etat = {
  ecran: 'accueil', // accueil | secteur | question | interstitiel | fin
  secteurId: null,
  sections: [],
  indexSection: 0,
  reponses: {},
  debut: Date.now(),
  interstitielsVus: [],
  champsEnErreur: [],
};

const INTERSTITIELS = {
  pilotage: { titre: 'On rentre dans le vif du sujet', texte: "Ces questions nous aident à comprendre comment vous pilotez vraiment votre entreprise aujourd'hui. Prenez un instant, c'est la partie la plus utile pour nous." },
  secteur: { titre: 'Place aux questions sur votre métier', texte: 'Quelques questions pensées spécialement pour votre secteur d\\'activité.' },
  pivot: { titre: 'Presque à mi-chemin', texte: "Voici ce qu'on est en train de construire pour vous." },
  prix: { titre: 'Encore un petit effort', texte: 'Dernière ligne droite avant la fin — merci pour votre patience.' },
};

function chargerBrouillon() {
  try {
    const brut = localStorage.getItem(CLE_STOCKAGE);
    if (brut) Object.assign(etat, JSON.parse(brut));
  } catch (e) { /* stockage indisponible : on continue sans brouillon */ }
}

function sauvegarderBrouillon() {
  try {
    localStorage.setItem(CLE_STOCKAGE, JSON.stringify({
      secteurId: etat.secteurId, indexSection: etat.indexSection, reponses: etat.reponses,
      interstitielsVus: etat.interstitielsVus,
    }));
  } catch (e) { /* silencieux */ }
}

async function api(chemin, options) {
  const res = await fetch(chemin, options);
  if (!res.ok) throw new Error('Erreur réseau');
  return res.json();
}

function rendre() {
  if (etat.ecran === 'accueil') return rendreAccueil();
  if (etat.ecran === 'secteur') return rendreSecteur();
  if (etat.ecran === 'interstitiel') return rendreInterstitiel();
  if (etat.ecran === 'question') return rendreQuestion();
  if (etat.ecran === 'fin') return rendreFin();
}

let dernierEcranAnime = null;
function animerCarte(cle) {
  if (cle !== undefined) {
    if (cle === dernierEcranAnime) return;
    dernierEcranAnime = cle;
  }
  const carte = document.querySelector('.carte');
  if (carte) carte.classList.add('anime');
}

function ruban() {
  return \`
    <div class="poignee"><span></span></div>
    <div class="ruban">
      <svg viewBox="0 0 500 120" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="degradeRuban" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0a8a63" />
            <stop offset="100%" stop-color="#34d399" />
          </linearGradient>
        </defs>
        <path d="M-10,65 C 40,15 80,115 130,65 C 180,15 220,115 270,65 C 320,15 360,115 410,65 C 445,35 470,80 510,55"
          stroke="url(#degradeRuban)" stroke-width="30" fill="none" stroke-linecap="round" />
      </svg>
    </div>
  \`;
}

function rendreAccueil() {
  app.innerHTML = \`
    <div class="marque">Kombi</div>
    <div class="carte intro">
      \${ruban()}
      <div class="carte-contenu">
        <span class="badge">Environ 8 à 10 minutes</span>
        <h1>Aidez-nous à construire un outil qui colle à votre réalité</h1>
        <p>Nous préparons un outil pour aider les dirigeants comme vous à piloter leur entreprise —
        ventes, stock, argent, décisions — sans prise de tête. Vos réponses restent confidentielles
        et servent uniquement à construire un outil qui répond à vos vrais besoins.</p>
        <p>Il n'y a pas de bonne ou de mauvaise réponse. Répondez comme vous le vivez vraiment.</p>
        <button class="btn-primaire" style="width:100%;margin-top:8px" id="btn-commencer">Commencer</button>
      </div>
    </div>
  \`;
  document.getElementById('btn-commencer').onclick = () => { etat.ecran = 'secteur'; rendre(); };
  animerCarte('accueil');
}

async function rendreSecteur() {
  app.innerHTML = \`
    <div class="marque">Kombi</div>
    <div class="carte">
      \${ruban()}
      <div class="carte-contenu">
        <h1 class="titre-section">Quel est le secteur principal de votre activité ?</h1>
        <div class="grille-secteurs" id="grille"></div>
      </div>
    </div>\`;
  const secteurs = await api('/api/secteurs');
  const grille = document.getElementById('grille');
  grille.innerHTML = secteurs.map(s => \`
    <div class="carte-secteur\${etat.secteurId === s.id ? ' selectionne' : ''}" data-id="\${s.id}">\${s.label}</div>\`).join('');
  grille.querySelectorAll('.carte-secteur').forEach(el => {
    el.onclick = async () => {
      etat.secteurId = el.dataset.id;
      etat.sections = await api('/api/questionnaire/' + etat.secteurId);
      etat.indexSection = 0;
      etat.ecran = 'question';
      sauvegarderBrouillon();
      rendre();
    };
  });
  animerCarte('secteur');
}

function rendreInterstitiel() {
  const info = INTERSTITIELS[etat.interstitielSectionId] || { titre: 'On continue', texte: '' };
  app.innerHTML = \`
    <div class="carte interstitiel">
      \${ruban()}
      <div class="carte-contenu">
        <h1>\${info.titre}</h1>
        <p>\${info.texte}</p>
        <button class="btn-primaire" style="width:100%" id="btn-interstitiel-continuer">C'est parti</button>
      </div>
    </div>
  \`;
  document.getElementById('btn-interstitiel-continuer').onclick = () => {
    etat.interstitielsVus.push(etat.interstitielSectionId);
    etat.ecran = 'question';
    sauvegarderBrouillon();
    rendre();
  };
  animerCarte('interstitiel-' + etat.interstitielSectionId);
}

function champVisible(champ) {
  if (!champ.condition) return true;
  const valeur = etat.reponses[champ.condition.champId];
  if (!valeur) return false;
  const valeurs = Array.isArray(valeur) ? valeur : [valeur];
  return champ.condition.valeurs.some(v => valeurs.includes(v));
}

function rendreChampContenu(champ) {
  const valeur = etat.reponses[champ.id];
  if (champ.type === 'message') {
    return \`<div class="message-valeur"><h3>\${champ.titre}</h3><p>\${champ.corps}</p></div>\`;
  }
  if (champ.type === 'choix_unique') {
    return \`<div class="options" data-id="\${champ.id}" data-type="unique">\${champ.options.map(o => \`
      <label class="option\${valeur === o ? ' coche' : ''}"><span>\${o}</span><input type="radio" name="\${champ.id}" value="\${o}" \${valeur === o ? 'checked' : ''}/></label>
    \`).join('')}</div>\`;
  }
  if (champ.type === 'choix_multiple') {
    const actuelles = Array.isArray(valeur) ? valeur : [];
    return \`<div class="options" data-id="\${champ.id}" data-type="multiple" data-max="\${champ.max || ''}">\${champ.options.map(o => \`
      <label class="option\${actuelles.includes(o) ? ' coche' : ''}"><span>\${o}</span><input type="checkbox" value="\${o}" \${actuelles.includes(o) ? 'checked' : ''}/></label>
    \`).join('')}</div>\`;
  }
  if (champ.type === 'echelle') {
    const points = [];
    for (let i = champ.min; i <= champ.max; i++) points.push(i);
    return \`
      <div class="echelle" data-id="\${champ.id}" data-type="echelle">\${points.map(p => \`
        <div class="point\${valeur === p ? ' coche' : ''}" data-valeur="\${p}">\${p}</div>
      \`).join('')}</div>
      <div class="echelle-labels"><span>\${champ.labelMin}</span><span>\${champ.labelMax}</span></div>\`;
  }
  if (champ.type === 'texte_ouvert') {
    return \`<textarea data-id="\${champ.id}" data-type="texte" rows="3">\${valeur || ''}</textarea>\`;
  }
  if (champ.type === 'nombre') {
    return \`<div class="champ-nombre-ligne"><input type="number" min="0" step="500" data-id="\${champ.id}" data-type="nombre" value="\${valeur || ''}"/><span class="unite">\${champ.unite}</span></div>\`;
  }
  if (champ.type === 'texte_court') {
    return \`<input type="text" placeholder="\${champ.placeholder || ''}" data-id="\${champ.id}" data-type="texte" value="\${valeur || ''}"/>\`;
  }
  if (champ.type === 'telephone') {
    return \`<input type="tel" inputmode="tel" placeholder="Ex : 6 90 00 00 00" data-id="\${champ.id}" data-type="texte" value="\${valeur || ''}"/>\`;
  }
  if (champ.type === 'email') {
    return \`<input type="email" inputmode="email" placeholder="Ex : jean@exemple.com" data-id="\${champ.id}" data-type="texte" value="\${valeur || ''}"/>\`;
  }
  return '';
}

function indiceType(champ) {
  if (champ.type === 'choix_unique') return 'Choix unique';
  if (champ.type === 'choix_multiple') return champ.max ? \`Plusieurs réponses possibles (max \${champ.max})\` : 'Plusieurs réponses possibles';
  return null;
}

function estRepondu(champ) {
  const valeur = etat.reponses[champ.id];
  if (champ.type === 'message') return true;
  if (champ.type === 'choix_multiple') return Array.isArray(valeur) && valeur.length > 0;
  if (champ.type === 'echelle' || champ.type === 'nombre') return typeof valeur === 'number' && !Number.isNaN(valeur);
  return typeof valeur === 'string' && valeur.trim().length > 0;
}

function rendreQuestion() {
  const section = etat.sections[etat.indexSection];
  const pourcentage = Math.round(((etat.indexSection) / etat.sections.length) * 100);
  const champsVisibles = section.champs.filter(champVisible);

  app.innerHTML = \`
    <div class="barre-progression"><div class="piste"><div class="remplissage" style="width:\${pourcentage}%"></div></div></div>
    <div class="carte">
      \${ruban()}
      <div class="carte-contenu">
        <h1 class="titre-section">\${section.titre}</h1>
        <div class="compteur-section">Étape \${etat.indexSection + 1} / \${etat.sections.length} — répondez à tout pour continuer</div>
        \${champsVisibles.map(c => c.type === 'message' ? rendreChampContenu(c) : \`
          <div class="champ\${etat.champsEnErreur.includes(c.id) ? ' erreur' : ''}" data-champ-id="\${c.id}">
            <label class="libelle">\${c.label}</label>
            \${indiceType(c) ? \`<span class="hint">\${indiceType(c)}</span>\` : ''}
            \${c.aide ? \`<div class="aide">\${c.aide}</div>\` : ''}
            \${rendreChampContenu(c)}
            \${etat.champsEnErreur.includes(c.id) ? '<div class="message-erreur">Merci de répondre à cette question.</div>' : ''}
          </div>
        \`).join('')}
        <div class="boutons">
          \${etat.indexSection > 0 ? '<button class="btn-secondaire" id="btn-retour">Retour</button>' : ''}
          <button class="btn-primaire" id="btn-suivant">\${etat.indexSection === etat.sections.length - 1 ? 'Terminer' : 'Continuer'}</button>
        </div>
      </div>
    </div>
  \`;

  attacherEcouteurs(section);

  const btnRetour = document.getElementById('btn-retour');
  if (btnRetour) btnRetour.onclick = () => { etat.indexSection--; etat.champsEnErreur = []; sauvegarderBrouillon(); rendre(); };

  document.getElementById('btn-suivant').onclick = async () => {
    const manquants = champsVisibles.filter(c => !estRepondu(c)).map(c => c.id);
    if (manquants.length > 0) {
      etat.champsEnErreur = manquants;
      rendre();
      const carte = document.querySelector('.carte');
      if (carte) carte.classList.add('secoue');
      const premier = document.querySelector('.champ.erreur');
      if (premier) premier.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    etat.champsEnErreur = [];
    if (etat.indexSection === etat.sections.length - 1) {
      await soumettre();
    } else {
      etat.indexSection++;
      const prochaine = etat.sections[etat.indexSection];
      if (prochaine && INTERSTITIELS[prochaine.id] && !etat.interstitielsVus.includes(prochaine.id)) {
        etat.ecran = 'interstitiel';
        etat.interstitielSectionId = prochaine.id;
      }
      sauvegarderBrouillon();
      rendre();
    }
  };

  animerCarte('question-' + etat.indexSection);
}

function effacerErreur(champId) {
  etat.champsEnErreur = etat.champsEnErreur.filter(id => id !== champId);
}

function attacherEcouteurs(section) {
  section.champs.forEach(champ => {
    if (champ.type === 'message') return;
    const conteneur = document.querySelector(\`[data-id="\${champ.id}"]\`);
    if (!conteneur) return;

    if (champ.type === 'choix_unique') {
      conteneur.querySelectorAll('input[type=radio]').forEach(input => {
        input.addEventListener('change', () => {
          etat.reponses[champ.id] = input.value;
          effacerErreur(champ.id);
          sauvegarderBrouillon();
          rendre();
        });
      });
    } else if (champ.type === 'choix_multiple') {
      conteneur.querySelectorAll('input[type=checkbox]').forEach(input => {
        input.addEventListener('change', () => {
          let actuelles = Array.isArray(etat.reponses[champ.id]) ? [...etat.reponses[champ.id]] : [];
          const max = parseInt(conteneur.dataset.max || '0', 10);
          if (input.checked) {
            if (max && actuelles.length >= max) { input.checked = false; return; }
            actuelles.push(input.value);
          } else {
            actuelles = actuelles.filter(v => v !== input.value);
          }
          etat.reponses[champ.id] = actuelles;
          effacerErreur(champ.id);
          sauvegarderBrouillon();
          rendre();
        });
      });
    } else if (champ.type === 'echelle') {
      conteneur.querySelectorAll('.point').forEach(el => {
        el.addEventListener('click', () => {
          etat.reponses[champ.id] = parseInt(el.dataset.valeur, 10);
          effacerErreur(champ.id);
          sauvegarderBrouillon();
          rendre();
        });
      });
    } else if (champ.type === 'texte_ouvert' || champ.type === 'texte_court' || champ.type === 'telephone' || champ.type === 'email') {
      conteneur.addEventListener('input', () => {
        etat.reponses[champ.id] = conteneur.value;
        effacerErreur(champ.id);
        sauvegarderBrouillon();
      });
    } else if (champ.type === 'nombre') {
      conteneur.addEventListener('input', () => {
        etat.reponses[champ.id] = conteneur.value ? Number(conteneur.value) : null;
        effacerErreur(champ.id);
        sauvegarderBrouillon();
      });
    }
  });
}

async function soumettre() {
  const bouton = document.getElementById('btn-suivant');
  bouton.disabled = true;
  bouton.textContent = 'Envoi...';
  try {
    await api('/api/reponses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secteur: etat.secteurId,
        reponses: etat.reponses,
        dureeSecondes: Math.round((Date.now() - etat.debut) / 1000),
        accepteRecontact: etat.reponses.interet_test === 'Oui',
        contact: [etat.reponses.telephone_repondant, etat.reponses.email_repondant].filter(Boolean).join(' / ') || null,
      }),
    });
    try { localStorage.removeItem(CLE_STOCKAGE); } catch (e) {}
    etat.ecran = 'fin';
    rendre();
  } catch (e) {
    bouton.disabled = false;
    bouton.textContent = 'Terminer';
    alert("L'envoi a échoué. Vérifiez votre connexion et réessayez.");
  }
}

function lancerConfettis() {
  const couleurs = ['#10B981', '#0a8a63', '#34d399', '#16231f'];
  for (let i = 0; i < 60; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = Math.random() * 100 + 'vw';
    piece.style.background = couleurs[Math.floor(Math.random() * couleurs.length)];
    piece.style.animationDuration = (2 + Math.random() * 1.5) + 's';
    piece.style.animationDelay = (Math.random() * 0.4) + 's';
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 4000);
  }
}

function rendreFin() {
  app.innerHTML = \`
    <div class="carte remerciement">
      \${ruban()}
      <div class="carte-contenu">
        <h1>Merci beaucoup, c'est dans la boîte</h1>
        <p>Vos réponses vont directement servir à construire un outil qui correspond à votre réalité.
        Si vous avez laissé vos coordonnées, on revient vers vous bientôt.</p>
      </div>
    </div>
  \`;
  animerCarte('fin');
  lancerConfettis();
}

chargerBrouillon();
if (etat.secteurId && etat.sections.length === 0) {
  api('/api/questionnaire/' + etat.secteurId).then(sections => { etat.sections = sections; etat.ecran = 'question'; rendre(); });
} else if (etat.secteurId) {
  etat.ecran = 'question';
  rendre();
} else {
  rendre();
}
`;

export const PAGE_HTML = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Kombi — Enquête dirigeants d'entreprise</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
<style>
  :root {
    --emeraude: #10B981;
    --emeraude-fonce: #0a8a63;
    --emeraude-clair: #d1fae5;
    --fond: #eef1ef;
    --carte: #ffffff;
    --gris-groupe: #f4f5f3;
    --texte: #16231f;
    --texte-doux: #667169;
    --bordure: #e7ebe8;
    --danger: #dc2626;
  }
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  body {
    margin: 0; background: var(--fond); color: var(--texte);
    font-family: 'DM Sans', system-ui, sans-serif; line-height: 1.5;
  }
  h1, h2, h3, .titre-marque { font-family: 'Space Grotesk', system-ui, sans-serif; font-weight: 700; }
  #app { max-width: 440px; margin: 0 auto; padding: 14px 12px 40px; min-height: 100vh; }
  .barre-progression { padding: 4px 4px 10px; }
  .barre-progression .piste { height: 5px; background: var(--bordure); border-radius: 3px; overflow: hidden; }
  .barre-progression .remplissage { height: 100%; background: var(--emeraude); transition: width .3s ease; }
  .marque { text-align: center; font-weight: 700; color: var(--texte-doux); font-size: 13px; letter-spacing: .04em; text-transform: uppercase; margin-bottom: 2px; }

  .carte { position: relative; background: var(--carte); border-radius: 28px; overflow: hidden; box-shadow: 0 1px 2px rgba(16,20,18,.04), 0 16px 32px rgba(16,20,18,.06); }
  .poignee { position: relative; z-index: 2; display: flex; justify-content: center; padding-top: 10px; }
  .poignee span { width: 36px; height: 4px; border-radius: 2px; background: rgba(22,35,31,.16); }
  .ruban { margin-top: -6px; line-height: 0; }
  .ruban svg { display: block; width: 100%; height: 108px; }
  .carte-contenu { padding: 22px 22px 26px; }

  .intro .badge { display: inline-block; background: var(--emeraude-clair); color: var(--emeraude-fonce); padding: 4px 11px; border-radius: 999px; font-size: 12.5px; font-weight: 600; margin-bottom: 14px; }
  .carte-contenu h1 { font-size: 25px; line-height: 1.2; margin: 0 0 10px; }
  .intro p { color: var(--texte-doux); font-size: 14.5px; margin: 0 0 10px; }

  .grille-secteurs { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 6px; }
  .carte-secteur {
    border: 1.5px solid var(--bordure); border-radius: 14px; padding: 15px 12px; text-align: center;
    background: var(--gris-groupe); cursor: pointer; font-size: 13.5px; font-weight: 600; transition: all .15s ease;
  }
  .carte-secteur.selectionne { border-color: var(--emeraude); background: var(--emeraude-clair); color: var(--emeraude-fonce); }

  h1.titre-section { font-size: 22px; line-height: 1.25; margin: 0 0 6px; }
  .compteur-section { color: var(--texte-doux); font-size: 12.5px; margin-bottom: 18px; }

  .champ { margin-bottom: 20px; }
  .champ label.libelle { display: block; font-weight: 600; margin-bottom: 8px; font-size: 15px; }
  .champ .aide { color: var(--texte-doux); font-size: 13px; margin-top: -4px; margin-bottom: 8px; }
  .hint { display: inline-block; font-size: 11.5px; font-weight: 600; color: var(--texte-doux); background: var(--gris-groupe); padding: 2px 9px; border-radius: 999px; margin-bottom: 9px; }

  .options { background: var(--gris-groupe); border-radius: 16px; overflow: hidden; }
  .option {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    padding: 14px 15px; cursor: pointer; font-size: 14.5px; border-bottom: 1px solid rgba(22,35,31,.06);
  }
  .option:last-child { border-bottom: none; }
  .option.coche { font-weight: 700; color: var(--emeraude-fonce); }
  .option input { accent-color: var(--emeraude); width: 19px; height: 19px; flex-shrink: 0; }

  textarea, input[type=text], input[type=number], input[type=tel] {
    width: 100%; border: none; border-radius: 14px; padding: 13px 14px; background: var(--gris-groupe);
    font-family: inherit; font-size: 14.5px; resize: vertical; color: var(--texte);
  }
  textarea:focus, input:focus { outline: 2px solid var(--emeraude); outline-offset: 1px; }

  .echelle { display: flex; justify-content: space-between; gap: 6px; background: var(--gris-groupe); border-radius: 16px; padding: 6px; }
  .echelle .point {
    flex: 1; text-align: center; border-radius: 11px; padding: 10px 4px;
    cursor: pointer; font-weight: 700;
  }
  .echelle .point.coche { background: var(--emeraude); color: white; }
  .echelle-labels { display: flex; justify-content: space-between; font-size: 11.5px; color: var(--texte-doux); margin-top: 6px; }

  .message-valeur { background: linear-gradient(135deg, var(--emeraude-fonce), var(--emeraude)); color: white; border-radius: 18px; padding: 20px; margin-bottom: 20px; }
  .message-valeur h3 { margin: 0 0 8px; font-size: 17px; }
  .message-valeur p { margin: 0; font-size: 14.5px; opacity: .95; }

  .boutons { display: flex; flex-direction: column; gap: 10px; margin-top: 26px; }
  button { font-family: inherit; font-size: 15.5px; font-weight: 700; border-radius: 999px; border: none; cursor: pointer; padding: 16px 20px; }
  .btn-primaire { background: var(--emeraude); color: white; width: 100%; }
  .btn-primaire:hover { background: var(--emeraude-fonce); }
  .btn-primaire:disabled { background: #b6bdb9; cursor: not-allowed; }
  .btn-secondaire { background: transparent; color: var(--texte-doux); padding: 6px; }

  .unite { color: var(--texte-doux); font-size: 13px; margin-left: 8px; }
  .champ-nombre-ligne { display: flex; align-items: center; }
  .champ-nombre-ligne input { max-width: 160px; }

  .remerciement .carte-contenu { text-align: center; padding-top: 26px; }
  [hidden] { display: none !important; }

  /* Animations */
  @keyframes entreeCarte { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
  .carte.anime { animation: entreeCarte .35s cubic-bezier(.2,.7,.3,1); }
  @keyframes secoue { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-6px); } 40% { transform: translateX(6px); } 60% { transform: translateX(-4px); } 80% { transform: translateX(4px); } }
  .secoue { animation: secoue .4s ease; }
  button { transition: transform .1s ease, background-color .15s ease; }
  button:active { transform: scale(.97); }
  .interstitiel .carte-contenu { text-align: center; padding-top: 30px; }
  .interstitiel h1 { font-size: 23px; margin: 0 0 10px; }
  .interstitiel p { color: var(--texte-doux); font-size: 15px; margin: 0 0 24px; }
  .champ.erreur .options, .champ.erreur textarea, .champ.erreur input, .champ.erreur .echelle { outline: 1.5px solid var(--danger); }
  .champ.erreur .message-erreur { color: var(--danger); font-size: 12.5px; margin-top: 6px; font-weight: 600; }
  .confetti-piece { position: fixed; top: -12px; width: 8px; height: 14px; opacity: .9; z-index: 999; pointer-events: none; animation: chute linear forwards; border-radius: 2px; }
  @keyframes chute { to { transform: translateY(110vh) rotate(540deg); opacity: 0; } }
</style>
</head>
<body>
<div id="app"></div>
<script>
${SCRIPT}
</script>
</body>
</html>`;

