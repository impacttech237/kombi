/** Ctrl K : aller à un écran, lancer une action, retrouver un article, un contact, une facture. */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Command } from 'cmdk';
import { ClipboardList, FileText, Package, PackagePlus, ScrollText, ShoppingCart, UserPlus, UserRound, type LucideIcon } from 'lucide-react';
import type { Permission } from '@kombi/shared';
import { rechercher, type Resultat } from '../lib/api.js';
import { contient } from '../lib/format.js';
import { useEspace } from '../lib/espace.js';
import { ecransPour } from '../nav.js';

const ACTIONS: { nom: string; vers: string; Icone: LucideIcon; droit: Permission }[] = [
  { nom: 'Nouvelle vente', vers: '/caisse', Icone: ShoppingCart, droit: 'vente:create' },
  { nom: 'Nouvelle dépense', vers: '/depenses?nouveau=1', Icone: ScrollText, droit: 'depense:manage' },
  { nom: 'Nouvelle facture', vers: '/factures?nouveau=facture', Icone: FileText, droit: 'facture:manage' },
  { nom: 'Nouveau devis', vers: '/factures?nouveau=devis', Icone: FileText, droit: 'facture:manage' },
  { nom: 'Nouvel article', vers: '/stock?nouveau=1', Icone: PackagePlus, droit: 'stock:manage' },
  { nom: 'Nouveau contact', vers: '/contacts?nouveau=1', Icone: UserPlus, droit: 'tiers:manage' },
];
const VERS: Record<Resultat['type'], { chemin: string; Icone: LucideIcon }> = {
  produit: { chemin: '/stock', Icone: Package }, tiers: { chemin: '/contacts', Icone: UserRound }, facture: { chemin: '/factures', Icone: FileText },
  depense: { chemin: '/depenses', Icone: ScrollText }, commande: { chemin: '/commandes', Icone: ClipboardList },
};

export function Commande({ fermer }: { fermer: () => void }) {
  const { entreprise, id, peut } = useEspace();
  const aller = useNavigate();
  const [q, setQ] = useState('');
  const [trouves, setTrouves] = useState<Resultat[]>([]);
  const [choix, setChoix] = useState('');
  useEffect(() => {
    if (q.trim().length < 2) { setTrouves([]); return; }
    let vivant = true;
    const t = window.setTimeout(() => { rechercher(id, q.trim()).then((r) => {
      if (!vivant) return;
      setTrouves(r);
      if (r[0]) setChoix(r[0].type + r[0].id); // Entrée ouvre ce qu'on cherchait, pas un écran
    }).catch(() => {}); }, 180);
    return () => { vivant = false; window.clearTimeout(t); };
  }, [q, id]);
  const ouvrir = (vers: string) => { fermer(); aller(vers); };

  return (
    <Command.Dialog open onOpenChange={(o) => { if (!o) fermer(); }} label="Recherche" className="k-cmd" overlayClassName="k-voile" contentClassName="k-cmd-c" loop
      value={choix} onValueChange={setChoix} filter={(valeur, cherche) => (contient(valeur, cherche) ? 1 : 0)}>
      <Command.Input value={q} onValueChange={setQ} placeholder="Article, client, facture, écran" />
      <Command.List>
        {!trouves.length && <Command.Empty>Aucun résultat</Command.Empty>}
        {trouves.length > 0 && (
          <Command.Group heading="Résultats" forceMount>
            {trouves.map((r) => { const v = VERS[r.type]; return (
              <Command.Item key={r.type + r.id} value={r.type + r.id} forceMount onSelect={() => ouvrir(`${v.chemin}?id=${r.id}`)}><v.Icone /><span>{r.titre}</span><small>{r.detail}</small></Command.Item>
            ); })}
          </Command.Group>
        )}
        <Command.Group heading="Créer">
          {ACTIONS.filter((a) => peut(a.droit) && !(a.vers.startsWith('/stock') && entreprise.secteur === 'service')).map((a) => (
            <Command.Item key={a.nom} value={a.nom} onSelect={() => ouvrir(a.vers)}><a.Icone /><span>{a.nom}</span></Command.Item>
          ))}
        </Command.Group>
        <Command.Group heading="Aller à">
          {ecransPour(entreprise).map((e) => (
            <Command.Item key={e.chemin} value={`${e.nom} ${e.mots ?? ''}`} onSelect={() => ouvrir(e.chemin)}><e.Icone /><span>{e.nom}</span></Command.Item>
          ))}
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}
