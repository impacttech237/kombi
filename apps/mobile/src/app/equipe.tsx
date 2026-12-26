import { UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { ajouterMembre, changerRoleMembre, listerMembres, retirerMembre, type Membre } from '../commun/api';
import { annoncer, Badge, Bouton, Carte, Confirmer, Etat, Formulaire, Ligne, Liste, Page, Pastille, T, Texte } from '../composants/kit';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees';
import { nomRole } from '../lib/format';
import { useEspace } from '../lib/session';

const ROLES: Record<string, string> = {
  admin: 'Voit et fait tout, y compris gérer l’équipe', gerant: "Tout au quotidien, sauf l'équipe et les réglages", caissier: 'Vend, encaisse et compte sa caisse. Ne voit ni les marges ni les soldes',
  magasinier: 'Reçoit la marchandise et corrige le stock', comptable: 'Consulte les comptes sans rien modifier aux opérations', employe: 'Suit ses commandes et ses tâches',
};
const options = Object.keys(ROLES).map((r) => ({ value: r, label: nomRole[r]! }));
export default function Equipe() {
  const { id } = useEspace(); const membres = useDonnees(id, 'membres', listerMembres); const [ajout, setAjout] = useState(false); const [m, setM] = useState<Membre | null>(null);
  return (
    <Page>
      <Bouton bloc Icone={UserPlus} onClick={() => setAjout(true)}>Ajouter une personne</Bouton>
      <Carte nue><Etat d={membres}>{(l) => l.map((x) => <Ligne key={x.id} avant={<Pastille nom={x.nom} />} titre={x.nom} detail={x.email} droite={<Badge>{nomRole[x.role] ?? x.role}</Badge>} onClick={() => setM(x)} />)}</Etat></Carte>
      <Carte nue titre="Qui peut faire quoi">{options.map((o) => <Ligne key={o.value} titre={o.label} detail={<T s="petit">{ROLES[o.value]}</T>} />)}</Carte>
      {ajout && <Ajout fermer={() => setAjout(false)} />}{m && <Modifier m={m} fermer={() => setM(null)} />}
    </Page>
  );
}
function Ajout({ fermer }: { fermer: () => void }) {
  const { id } = useEspace(); const [email, setEmail] = useState(''); const [role, setRole] = useState('caissier'); const envoi = useEnvoi();
  return <Formulaire titre="Ajouter une personne" detail="Elle doit d'abord créer son compte Kombi avec cette adresse" fermer={fermer} bouton="Ajouter à l'équipe" bloque={!email.includes('@')} charge={envoi.charge} erreur={envoi.erreur} valider={() => void envoi.lancer(async () => { await ajouterMembre(id, { email: email.trim().toLowerCase(), role }); annoncer('Personne ajoutée'); void rafraichir(); fermer(); })}>
    <Texte label="Son adresse email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} value={email} onChange={setEmail} autoFocus /><Liste label="Son rôle" value={role} onChange={setRole} options={options} aide={ROLES[role]} /></Formulaire>;
}
function Modifier({ m, fermer }: { m: Membre; fermer: () => void }) {
  const { id } = useEspace(); const [role, setRole] = useState(m.role); const [retirer, setRetirer] = useState(false); const envoi = useEnvoi();
  return <Formulaire titre={m.nom} detail={m.email} fermer={fermer} bouton="Enregistrer" bloque={role === m.role} charge={envoi.charge} erreur={envoi.erreur} valider={() => void envoi.lancer(async () => { await changerRoleMembre(id, m.id, role); annoncer('Rôle changé'); void rafraichir(); fermer(); })}>
    <Liste label="Rôle" value={role} onChange={setRole} options={options} aide={ROLES[role]} /><Bouton bloc ton="texte" onClick={() => setRetirer(true)}>Retirer de l'équipe</Bouton>
    {retirer && <Confirmer titre={`Retirer ${m.nom} ?`} bouton="Retirer de l'équipe" fermer={() => setRetirer(false)} faire={async () => { await retirerMembre(id, m.id); void rafraichir(); fermer(); }}>Cette personne n'aura plus accès à l'entreprise. Ce qu'elle a enregistré reste.</Confirmer>}
  </Formulaire>;
}
