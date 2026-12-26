-- Réponses au questionnaire terrain Kombi. Une ligne = un répondant.
-- reponses_json contient l'intégralité des réponses (communes + spécifiques au secteur),
-- pour rester flexible pendant que le questionnaire évolue sans migration à chaque fois.

CREATE TABLE reponse (
  id              TEXT PRIMARY KEY,
  secteur         TEXT NOT NULL,
  langue          TEXT NOT NULL DEFAULT 'fr',
  reponses_json   TEXT NOT NULL,
  duree_secondes  INTEGER,
  pays            TEXT,
  ville           TEXT,
  accepte_recontact INTEGER NOT NULL DEFAULT 0,
  contact         TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_reponse_secteur ON reponse(secteur);
CREATE INDEX idx_reponse_created_at ON reponse(created_at);
