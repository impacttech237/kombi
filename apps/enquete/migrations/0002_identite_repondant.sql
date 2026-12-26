-- Identification du répondant, capturée obligatoirement en début de questionnaire.
-- Dénormalisé en colonnes dédiées (en plus du JSON complet) pour faciliter le suivi
-- et les relances (recoupement avec l'intention de test de la section pivot).

ALTER TABLE reponse ADD COLUMN nom_repondant TEXT;
ALTER TABLE reponse ADD COLUMN telephone_repondant TEXT;
ALTER TABLE reponse ADD COLUMN nom_entreprise TEXT;
