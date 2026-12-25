import { useEffect, useRef, useState } from 'react';
import { Check, CircleX, Mic, Send, Trash2 } from 'lucide-react';
import { demanderAssistant, effacerAssistant, historiqueAssistant, messageErreur, rappelsAssistant, reglerRappel, repondreProposition, type Proposition } from '../lib/api.js';
import { rafraichir, useDonnees } from '../lib/donnees.js';
import { useEspace } from '../lib/espace.js';
import { useEnLigne } from '../offline/useReseau.js';
import { Bascule, Bouton, Carte, Page } from '../components/kit.js';
import { Marque } from '../components/Marque.js';

interface Bulle { role: 'user' | 'assistant'; content: string; propositions?: (Proposition & { etat?: 'ok' | 'non' | 'erreur'; retour?: string })[] }
interface Dictee { lang: string; interimResults: boolean; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; onerror: () => void; start(): void; stop(): void }
const ClasseDictee = () => (window as unknown as Record<string, (new () => Dictee) | undefined>).SpeechRecognition ?? (window as unknown as Record<string, (new () => Dictee) | undefined>).webkitSpeechRecognition;

export function Assistant() {
  const { id, peut, nom } = useEspace();
  const enLigne = useEnLigne();
  const [bulles, setBulles] = useState<Bulle[]>([]);
  const [texte, setTexte] = useState(''); const [charge, setCharge] = useState(false); const [ecoute, setEcoute] = useState(false);
  const fin = useRef<HTMLDivElement>(null); const dictee = useRef<Dictee | null>(null);
  const rappels = useDonnees(peut('compta:read') && id, 'rappels', rappelsAssistant);
  const matin = !!rappels.data?.some((r) => r.type === 'resume_matin' && r.actif);
  useEffect(() => { historiqueAssistant(id).then(setBulles).catch(() => {}); return () => dictee.current?.stop(); }, [id]);
  useEffect(() => { fin.current?.scrollIntoView({ block: 'end' }); }, [bulles, charge]);

  async function envoyer(q: string) {
    const m = q.trim(); if (!m || charge) return;
    setTexte(''); setBulles((b) => [...b, { role: 'user', content: m }]); setCharge(true);
    try { const r = await demanderAssistant(id, m); setBulles((b) => [...b, { role: 'assistant', content: r.reponse, propositions: r.propositions }]); }
    catch (e) { setBulles((b) => [...b, { role: 'assistant', content: `Je n'ai pas pu répondre. ${messageErreur(e)}` }]); }
    finally { setCharge(false); }
  }
  async function trancher(i: number, p: Proposition, accepte: boolean) {
    const poser = (x: { etat: 'ok' | 'non' | 'erreur'; retour: string }) => setBulles((b) => b.map((m, k) => k === i ? { ...m, propositions: m.propositions?.map((y) => y.id === p.id ? { ...y, ...x } : y) } : m));
    try { const r = await repondreProposition(id, p.id, accepte); poser({ etat: accepte ? 'ok' : 'non', retour: r.message }); if (accepte) rafraichir(); }
    catch (e) { poser({ etat: 'erreur', retour: messageErreur(e) }); }
  }
  function dicter() {
    if (ecoute) { dictee.current?.stop(); return; }
    const D = ClasseDictee(); if (!D) return;
    const d = new D(); dictee.current = d; d.lang = 'fr-FR'; d.interimResults = true;
    d.onresult = (e) => setTexte(Array.from(e.results).map((r) => r[0].transcript).join(' '));
    d.onend = d.onerror = () => setEcoute(false);
    setEcoute(true); d.start();
  }
  const idees = [
    ...(peut('compta:read') ? ["Combien j'ai gagné ce mois-ci ?", 'Quel article me rapporte le plus ?'] : []), ...(peut('vente:read') ? ["Combien de ventes aujourd'hui ?", 'Qui me doit de l’argent ?'] : []),
    ...(peut('depense:manage') ? ['Note 5 000 francs de transport payés en espèces'] : []), ...(peut('stock:read') ? ['Que dois-je commander ?'] : []),
  ].slice(0, 5);

  return (
    <Page titre="Assistant" detail="Pose une question ou dicte une opération : rien n'est enregistré sans ton accord"
      actions={bulles.length > 0 && <Bouton petit ton="texte" Icone={Trash2} onClick={() => void effacerAssistant(id).then(() => setBulles([])).catch(() => {})}>Effacer</Bouton>}>
      <div className="k-conv">
        <div className="k-conv-l" aria-live="polite">
          {bulles.length === 0 && <>
            <div style={{ display: 'grid', gap: 12, justifyItems: 'center', textAlign: 'center', padding: '20px 0' }}><Marque taille={56} /><h2 style={{ fontSize: 22 }}>Que veux-tu savoir, {nom.split(' ')[0]} ?</h2></div>
            <div className="k-idees">{idees.map((x) => <button key={x} onClick={() => void envoyer(x)}>{x}</button>)}</div>
            {rappels.data && <Carte><Bascule label="Résumé chaque matin" detail="Les ventes d'hier, l'argent disponible et ce qui presse, ici à 8 h" value={matin} onChange={(v) => void reglerRappel(id, v).then(() => rappels.relire())} /></Carte>}
          </>}
          {bulles.map((b, i) => <div key={i} className="k-pile" style={{ gap: 10 }}>
            {b.content && <div className={`k-bulle ${b.role}`}>{b.content.replace(/\*\*/g, '')}</div>}
            {b.propositions?.map((p) => <div key={p.id} className="k-fiche-ia"><h3>{p.titre}</h3><ul>{p.lignes.map((l) => <li key={l}>{l}</li>)}</ul>
              {p.etat ? <p className={p.etat === 'ok' ? 'k-vert' : p.etat === 'erreur' ? 'k-rouge' : 'k-doux'} style={{ display: 'flex', gap: 8, fontWeight: 600 }}>{p.etat === 'ok' ? <Check /> : <CircleX />}{p.retour}</p>
                : <div className="k-duo"><Bouton ton="doux" onClick={() => void trancher(i, p, false)}>Non</Bouton><Bouton Icone={Check} onClick={() => void trancher(i, p, true)}>Enregistrer</Bouton></div>}</div>)}
          </div>)}
          {charge && <div className="k-bulle assistant k-doux">Je regarde tes chiffres…</div>}
          <div ref={fin} />
        </div>
        <form className="k-ecrire" onSubmit={(e) => { e.preventDefault(); void envoyer(texte); }}>
          <textarea rows={1} value={texte} maxLength={1000} disabled={!enLigne} aria-label="Ta question" placeholder={enLigne ? 'Écris ta question' : "L'assistant a besoin d'internet"} onChange={(e) => setTexte(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void envoyer(texte); } }} />
          {ClasseDictee() && enLigne && <Bouton ton={ecoute ? 'danger' : 'doux'} Icone={Mic} aria-label={ecoute ? 'Arrêter la dictée' : 'Dicter'} onClick={dicter} />}
          <Bouton type="submit" Icone={Send} aria-label="Envoyer" disabled={!texte.trim() || charge || !enLigne} />
        </form>
      </div>
    </Page>
  );
}
