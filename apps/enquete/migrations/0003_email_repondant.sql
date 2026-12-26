-- Email du répondant, désormais collecté à la fin (avec le téléphone) uniquement
-- si le répondant accepte de tester la solution — pas au tout début du questionnaire.

ALTER TABLE reponse ADD COLUMN email_repondant TEXT;
