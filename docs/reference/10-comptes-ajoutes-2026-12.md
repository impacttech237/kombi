# Comptes ajoutés le 2026-12-25 (refonte)

Source : Plan comptable général OHADA / SYSCOHADA (PDF « Nouvel acte uniforme OHADA Droit comptable »,
racine du dépôt), partie « Structure, contenu et fonctionnement des comptes ».

| Compte | Libellé officiel | Usage dans Kombi |
|---|---|---|
| **104** | Compte de l'exploitant | Solde et stock de départ, apports et retraits du patron |
| **4191** | Clients, avances et acomptes reçus | Échéance de commande encaissée avant facturation |
| **585** | Virements de fonds | Passage lors d'un transfert entre caisses (toujours soldé dans la même écriture) |
| **6317** | Frais sur instruments monnaie électronique | Frais d'un transfert parti d'un compte Mobile Money |
| **658** | Charges diverses | Écart de caisse négatif régularisé (voir 09 §2) |
| **758** | Produits divers | Écart de caisse positif régularisé (voir 09 §2) |

## 104 — fonctionnement (compte 104, p. 285-286)
- **Crédité**, en cours d'exercice, des apports et compléments d'apports financiers ou de biens, par le
  débit d'un compte de trésorerie ou des comptes d'actifs correspondants.
- **Débité** des retraits de fonds ou prélèvements de l'exploitant pour son usage personnel ou celui de
  sa famille, par le crédit des comptes d'actifs correspondants.
- **Exclusion** : dans une entité **non individuelle** (SARL, SA…), ces mouvements relèvent du compte
  **462 — Associés, comptes courants**. Kombi n'enregistre pas encore la forme juridique : le
  comptable d'une société doit reclasser 104 vers 462.
- Le compte est soldé à la clôture par le 103 (capital personnel). Kombi ne passe pas cette écriture :
  la clôture d'exercice n'est pas construite.

## Correction du fichier 09 §3
Le fichier 09 indique **6312** pour les frais Mobile Money. Le plan officiel donne **6312 « Frais sur
effets »** et **6317 « Frais sur instruments monnaie électronique »** : Kombi utilise **6317**.

## Report à nouveau à l'écran
Le bilan cumule les classes 1 à 5 de tous les exercices jusqu'à celui affiché. Le résultat des années
antérieures est présenté sur une ligne « 12 — Report à nouveau », calculée à l'affichage : aucune
écriture d'à-nouveau n'est passée.
