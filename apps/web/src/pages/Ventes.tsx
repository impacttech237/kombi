import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, FileText, LockKeyhole, MessageCircle, Printer, ShoppingCart } from 'lucide-react';
import { toast } from 'sonner';
import { annulerVente, cloturerCaisse, creerFactureDepuisVente, getVente, listerVentesRecentes, resumeJour, type ResumeJour } from '../lib/api.js';
import { rafraichir, useDonnees, useEnvoi } from '../lib/donnees.js';
import { useEspace, useOuvert } from '../lib/espace.js';
import { COMPTES, dateCourte, enDate, fcfa, heure, jourRelatif, MOYENS, nombre, nomMoyen, pluriel, parGroupe } from '../lib/format.js';
import { ouvrirPdf, partagerWhatsApp } from '../lib/partage.js';
import { jourLocal } from '../offline/db.js';
import { Paiement } from '../components/Paiement.js';
import { Bascule, Bouton, Carte, Chiffre, Confirmer, Etat, Feuille, Fiche, Formulaire, Ligne, Montant, Onglets, Page, Pastille, Rond, Statut, Texte, Vide } from '../components/kit.js';

export function Ventes() {
  const { id, peut } = useEspace();
  const [vue, setVue] = useState<'jour' | 'liste'>('jour');
  const [ouvert, setOuvert] = useOuvert('id');
  const [cloture, setCloture] = useState(false);
  return (
    <Page titre="Ventes et journée" actions={<>
      {peut('caisse:cloturer') && <Bouton ton="doux" Icone={LockKeyhole} onClick={() => setCloture(true)}>Compter la caisse</Bouton>}
      {peut('vente:create') && <Link className="k-bouton principal" to="/caisse"><ShoppingCart />Vendre</Link>}
    </>}>
      <Onglets label="Affichage" value={vue} onChange={setVue} options={[{ value: 'jour', label: 'Ma journée' }, { value: 'liste', label: 'Toutes les ventes' }]} />
      {vue === 'jour' ? <Journee /> : <Liste ouvrir={setOuvert} />}
      {ouvert && <Detail venteId={ouvert} fermer={() => setOuvert(null)} />}
      {cloture && <Cloture fermer={() => setCloture(false)} />}
    </Page>
  );
}

function Journee() {
  const { id } = useEspace();
  const auj = jourLocal();
  const [jour, setJour] = useState(auj);
  const r = useDonnees(id, `jour-${jour}`, (e) => resumeJour(e, jour));
  return <>
    <div className="k-rang"><Texte label="Jour" type="date" value={jour} max={auj} onChange={(v) => setJour(v || auj)} /></div>
    <Etat d={r}>{(j) => <Bilan j={j} />}</Etat>
  </>;
}

function Bilan({ j }: { j: ResumeJour }) {
  return <>
    <div className="k-chiffres">
      <Chiffre nom="Ventes" valeur={fcfa(j.ventes)} detail={[pluriel(j.nbVentes, 'vente'), j.nbFactures > 0 && pluriel(j.nbFactures, 'facture')].filter(Boolean).join(', ')} />
      <Chiffre nom="Dont à crédit" valeur={fcfa(j.ventesCredit)} />
      {j.marge !== undefined && <Chiffre nom="Marge" valeur={fcfa(j.marge)} detail="prix de vente moins coût" />}
      {j.depenses !== undefined && <Chiffre nom="Dépenses" valeur={fcfa(j.depenses)} />}
    </div>
    <div className="k-grille k-g2">
      {j.encaissements && j.decaissements && (
        <Carte titre="Argent du jour"><div className="k-tableau"><table>
          <thead><tr><th>Compte</th><th className="n">Entré</th><th className="n">Sorti</th></tr></thead>
          <tbody>{COMPTES.map((c) => <tr key={c.code}><td>{c.nom}</td><td className="n">{nombre(j.encaissements![c.code])}</td><td className="n">{nombre(j.decaissements![c.code])}</td></tr>)}</tbody>
        </table></div></Carte>
      )}
      <div className="k-pile">
        {j.parVendeur.length > 0 && <Carte nue titre="Par vendeur">{j.parVendeur.map((v) => <Ligne key={v.caissierId ?? 'x'} avant={<Pastille nom={v.nom} />} titre={v.nom} detail={pluriel(v.nb, 'vente')} droite={fcfa(v.total)} />)}</Carte>}
        <Carte nue titre="Articles vendus">{j.topArticles.length ? j.topArticles.map((a) => <Ligne key={a.designation} titre={a.designation} detail={pluriel(a.quantite, 'vendu')} droite={fcfa(a.montant)} />)
          : <Vide Icone={ShoppingCart} titre="Aucune vente ce jour" />}</Carte>
      </div>
    </div>
  </>;
}

function Liste({ ouvrir }: { ouvrir: (id: string) => void }) {
  const { id } = useEspace();
  const ventes = useDonnees(id, 'ventes-recentes', listerVentesRecentes);
  return (
    <Carte nue><Etat d={ventes}>{(l) => l.length === 0 ? <Vide Icone={ShoppingCart} titre="Aucune vente">Tes ventes apparaîtront ici.</Vide> : <ParJour liste={l} ouvrir={ouvrir} />}</Etat></Carte>
  );
}
function ParJour({ liste, ouvrir }: { liste: Awaited<ReturnType<typeof listerVentesRecentes>>; ouvrir: (id: string) => void }) {
  const jours = useMemo(() => parGroupe(liste, (v) => jourLocal(enDate(v.date))), [liste]);
  return <>{jours.map(([j, l]) => (
    <div key={j}>
      <div className="k-jour"><span>{jourRelatif(j)}</span><span className="k-num">{fcfa(l.filter((v) => v.statut !== 'annulee').reduce((s, v) => s + v.total_ttc, 0))}</span></div>
      {l.map((v) => { const M = MOYENS.find((m) => m.code === v.mode_paiement); return (
        <Ligne key={v.id} avant={<Rond Icone={M?.Icone ?? FileText} ton="gris" couleur={M?.couleur} />} titre={v.tiers_nom ?? 'Vente au comptoir'} detail={[heure(v.date), nomMoyen(v.mode_paiement)].filter(Boolean).join(' · ')}
          droite={fcfa(v.total_ttc)} sousDroite={v.statut !== 'payee' && <Statut code={v.statut} />} onClick={() => ouvrir(v.id)} />
      ); })}
    </div>
  ))}</>;
}

export function Detail({ venteId, fermer }: { venteId: string; fermer: () => void }) {
  const { id, peut, entreprise } = useEspace();
  const vente = useDonnees(id, `vente-${venteId}`, (e) => getVente(e, venteId));
  const [action, setAction] = useState<'annuler' | 'payer' | null>(null);
  const facture = useEnvoi();
  const v = vente.data;
  const du = v ? v.total_ttc - v.regle : 0;
  const credit = v && (v.statut === 'a_credit' || v.statut === 'payee_partiellement');
  return (
    <Feuille titre={v ? fcfa(v.total_ttc) : 'Vente'} detail={v && `${jourRelatif(v.date)}${heure(v.date) && `, ${heure(v.date)}`}`} fermer={fermer}
      pied={credit && peut('vente:create') && <Bouton bloc onClick={() => setAction('payer')}>Enregistrer un paiement</Bouton>}>
      <Etat d={vente}>{(d) => <>
        <div><Statut code={d.statut} retard={!!credit && !!d.date_echeance && d.date_echeance < jourLocal()} /></div>
        <div className="k-lignes">{d.lignes.map((l, i) => <Ligne key={i} titre={l.designation} detail={`${nombre(l.quantite)} x ${fcfa(l.prix_unitaire)}`} droite={fcfa(l.montant_ht)} />)}</div>
        <Fiche lignes={[
          d.tiers_nom && ['Client', d.tiers_nom], ['Paiement', nomMoyen(d.mode_paiement)], d.total_tva > 0 && ['TVA', fcfa(d.total_tva)],
          credit && ['Déjà payé', fcfa(d.regle)], credit && ['Reste à payer', fcfa(du)], credit && d.date_echeance && ['Date promise', dateCourte(d.date_echeance)],
        ]} />
        {facture.erreur && <p className="k-erreur">{facture.erreur}</p>}
        <div className="k-pile" style={{ gap: 8 }}>
          {d.statut !== 'annulee' && <>
            <Bouton bloc ton="doux" Icone={MessageCircle} onClick={() => void partagerWhatsApp(id, 'vente', d.id, d.tiers_telephone, `Votre reçu de ${fcfa(d.total_ttc)} chez ${entreprise.raison_sociale} :`)}>Envoyer le reçu sur WhatsApp</Bouton>
            <Bouton bloc ton="doux" Icone={Printer} onClick={() => void ouvrirPdf(id, `/api/ventes/${d.id}/recu`)}>Ouvrir le reçu</Bouton>
            {d.facture_id ? peut('facture:read') && <Link className="k-bouton doux bloc" to={`/factures?id=${d.facture_id}`}><FileText />Voir la facture</Link>
              : peut('facture:manage') && d.tiers_id && <Bouton bloc ton="doux" Icone={FileText} charge={facture.charge} onClick={() => void facture.lancer(async () => {
                const r = await creerFactureDepuisVente(id, d.id); toast.success(`Facture ${r.numero} créée`); rafraichir();
              })}>Faire une facture</Bouton>}
            {peut('vente:annuler') && !d.facture_id && <Bouton bloc ton="texte" Icone={Ban} onClick={() => setAction('annuler')}>Annuler cette vente</Bouton>}
          </>}
        </div>
      </>}</Etat>
      {action === 'annuler' && v && (
        <Confirmer titre="Annuler cette vente ?" bouton="Annuler la vente" fermer={() => setAction(null)} faire={async () => { await annulerVente(id, v.id); toast.success('Vente annulée'); rafraichir(); }}>
          <p>Les articles reviennent en stock{v.regle > 0 || v.mode_paiement ? ` et ${fcfa(v.mode_paiement ? v.total_ttc : v.regle)} sont à rendre au client` : ''}.</p>
          <p>La trace reste dans le journal.</p>
        </Confirmer>
      )}
      {action === 'payer' && v && <Paiement type="paiement_vente" cible={{ venteId: v.id }} reste={du} titre={v.tiers_nom ?? 'Paiement'} fermer={() => setAction(null)} />}
    </Feuille>
  );
}

/** Comptage de fin de journée. Le caissier compte sans voir le montant attendu : c'est ce qui rend le comptage utile. */
function Cloture({ fermer }: { fermer: () => void }) {
  const { id, peut } = useEspace();
  const [especes, setEspeces] = useState(''); const [note, setNote] = useState(''); const [regul, setRegul] = useState(false);
  const [bilan, setBilan] = useState<{ soldeCalcule?: number; ecart?: number } | null>(null);
  const envoi = useEnvoi();
  if (bilan) return (
    <Feuille titre="Caisse comptée" fermer={fermer} pied={<Bouton bloc onClick={fermer}>Terminé</Bouton>}>
      {bilan.ecart === undefined ? <Vide Icone={LockKeyhole} titre="C'est noté">Ton comptage est transmis au responsable.</Vide> : <>
        <Fiche lignes={[['Compté', fcfa(Number(especes))], ['Attendu', fcfa(bilan.soldeCalcule ?? 0)], ['Écart', <span key="e" className={bilan.ecart === 0 ? 'k-vert' : 'k-rouge'}>{bilan.ecart > 0 ? '+' : ''}{fcfa(bilan.ecart)}</span>]]} />
        {bilan.ecart === 0 ? <p className="k-info">La caisse est juste.</p> : <p className="k-doux">{bilan.ecart < 0 ? "Il manque de l'argent : cherche une dépense ou un retrait non saisi." : "Il y a trop d'argent : cherche une vente non saisie."}{regul && " L'écart a été passé en comptabilité."}</p>}
      </>}
    </Feuille>
  );
  return (
    <Formulaire titre="Compter la caisse" detail="Compte les billets et les pièces, puis écris le total" fermer={fermer} bouton="Enregistrer le comptage" charge={envoi.charge} erreur={envoi.erreur} bloque={especes === ''}
      valider={() => void envoi.lancer(async () => { setBilan(await cloturerCaisse(id, { especes: Number(especes), note: note.trim() || null, regulariser: regul })); rafraichir(); })}>
      <Montant label="Espèces comptées" value={especes} onChange={setEspeces} autoFocus />
      <Texte label="Remarque" value={note} onChange={setNote} maxLength={200} aide="Facultatif" />
      {peut('tresorerie:manage') && <Bascule label="Corriger la caisse si le compte est différent" detail="L'écart est enregistré, le solde devient celui que tu as compté" value={regul} onChange={setRegul} />}
    </Formulaire>
  );
}
