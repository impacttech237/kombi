import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { ajouterMembre, changerRoleMembre, listerMembres, retirerMembre, type Membre } from '../lib/api.js';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees.js';
import { useEspace } from '../lib/espace.js';
import { nomRole } from '../lib/format.js';
import { Bouton, Carte, Confirmer, Etat, Formulaire, Ligne, Liste, Page, Pastille, Texte } from '../components/kit.js';

const ROLES: Record<string, string> = {
  admin: 'Voit et fait tout, y compris gérer l’équipe', gerant: "Tout au quotidien, sauf l'équipe et les réglages", caissier: 'Vend, encaisse et compte sa caisse. Ne voit ni les marges ni les soldes',
  magasinier: 'Reçoit la marchandise et corrige le stock', comptable: 'Consulte les comptes sans rien modifier aux opérations', employe: 'Suit ses commandes et ses tâches',
};
const options = Object.keys(ROLES).map((r) => ({ value: r, label: nomRole[r]! }));

export function Equipe() {
  const { id } = useEspace();
  const membres = useDonnees(id, 'membres', listerMembres);
  const [ajout, setAjout] = useState(false); const [m, setM] = useState<Membre | null>(null);
  return (
    <Page titre="Équipe" actions={<Bouton Icone={UserPlus} onClick={() => setAjout(true)}>Ajouter une personne</Bouton>}>
      <Carte nue><Etat d={membres}>{(l) => l.map((x) => <Ligne key={x.id} avant={<Pastille nom={x.nom} />} titre={x.nom} detail={x.email} droite={<span className="k-badge">{nomRole[x.role] ?? x.role}</span>} onClick={() => setM(x)} />)}</Etat></Carte>
      <Carte titre="Qui peut faire quoi"><div className="k-prose">{options.map((o) => <p key={o.value}><b>{o.label}.</b> {ROLES[o.value]}.</p>)}</div></Carte>
      {ajout && <Ajout fermer={() => setAjout(false)} />}
      {m && <Modifier m={m} fermer={() => setM(null)} />}
    </Page>
  );
}
function Ajout({ fermer }: { fermer: () => void }) {
  const { id } = useEspace();
  const [email, setEmail] = useState(''); const [role, setRole] = useState('caissier'); const envoi = useEnvoi();
  return <Formulaire titre="Ajouter une personne" detail="Elle doit d'abord créer son compte Kombi avec cette adresse" fermer={fermer} bouton="Ajouter à l'équipe" bloque={!email.includes('@')} charge={envoi.charge} erreur={envoi.erreur}
    valider={() => void envoi.lancer(async () => { await ajouterMembre(id, { email: email.trim().toLowerCase(), role }); toast.success('Personne ajoutée'); rafraichir(); fermer(); })}>
    <Texte label="Son adresse email" type="email" value={email} onChange={setEmail} autoFocus /><Liste label="Son rôle" value={role} onChange={setRole} options={options} aide={ROLES[role]} />
  </Formulaire>;
}
function Modifier({ m, fermer }: { m: Membre; fermer: () => void }) {
  const { id } = useEspace();
  const [role, setRole] = useState(m.role); const [retirer, setRetirer] = useState(false); const envoi = useEnvoi();
  if (retirer) return <Confirmer titre={`Retirer ${m.nom} ?`} bouton="Retirer de l'équipe" fermer={fermer} faire={async () => { await retirerMembre(id, m.id); rafraichir(); }}><p>Cette personne n'aura plus accès à l'entreprise. Ce qu'elle a enregistré reste.</p></Confirmer>;
  return <Formulaire titre={m.nom} detail={m.email} fermer={fermer} bouton="Enregistrer" bloque={role === m.role} charge={envoi.charge} erreur={envoi.erreur} valider={() => void envoi.lancer(async () => { await changerRoleMembre(id, m.id, role); toast.success('Rôle changé'); rafraichir(); fermer(); })}>
    <Liste label="Rôle" value={role} onChange={setRole} options={options} aide={ROLES[role]} /><Bouton ton="texte" onClick={() => setRetirer(true)}>Retirer de l'équipe</Bouton>
  </Formulaire>;
}
