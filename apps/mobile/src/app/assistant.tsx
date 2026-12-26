import { Check, CircleX, Send, Trash2 } from 'lucide-react-native';
import { Stack } from 'expo-router';
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentRef } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { demanderAssistant, effacerAssistant, historiqueAssistant, rappelsAssistant, reglerRappel, repondreProposition, type Proposition } from '../commun/api';
import { annoncer, Bandeau, Bascule, Bouton, Carte, Confirmer, Duo, T } from '../composants/kit';
import { rafraichir, useDonnees } from '../lib/donnees';
import { messageErreur, reseau } from '../lib/http';
import { useEspace } from '../lib/session';
import { P, useC } from '../lib/theme';

interface Bulle { role: 'user' | 'assistant'; content: string; propositions?: (Proposition & { etat?: 'ok' | 'non' | 'erreur' | 'encours'; retour?: string })[] }
export default function Assistant() {
  const { id, peut, nom } = useEspace(); const C = useC(); const marges = useSafeAreaInsets(); const enLigne = useSyncExternalStore(reseau.suivre, reseau.lire, reseau.lire);
  const [bulles, setBulles] = useState<Bulle[]>([]); const [texte, setTexte] = useState(''); const [charge, setCharge] = useState(false); const [effacer, setEffacer] = useState(false); const liste = useRef<ComponentRef<typeof ScrollView>>(null);
  const rappels = useDonnees(peut('compta:read') && id, 'rappels', rappelsAssistant); const matin = !!rappels.data?.some((r) => r.type === 'resume_matin' && r.actif);
  // L'historique peut arriver après une première question : il se place avant elle, sans l'effacer.
  useEffect(() => { setBulles([]); let ici = true; historiqueAssistant(id).then((h) => { if (ici) setBulles((b) => [...h, ...b]); }).catch(() => {}); return () => { ici = false; }; }, [id]);
  async function envoyer(q: string) {
    const m = q.trim(); if (!m || charge) return;
    setTexte(''); setBulles((b) => [...b, { role: 'user', content: m }]); setCharge(true);
    try { const r = await demanderAssistant(id, m); setBulles((b) => [...b, { role: 'assistant', content: r.reponse, propositions: r.propositions }]); }
    catch (e) { setBulles((b) => [...b, { role: 'assistant', content: `Je n'ai pas pu répondre. ${messageErreur(e)}` }]); }
    setCharge(false);
  }
  async function trancher(i: number, p: Proposition, accepte: boolean) {
    const poser = (x: { etat: 'ok' | 'non' | 'erreur' | 'encours'; retour?: string }) => setBulles((b) => b.map((m, k) => k === i ? { ...m, propositions: m.propositions?.map((y) => y.id === p.id ? { ...y, ...x } : y) } : m));
    poser({ etat: 'encours', retour: 'Un instant…' });
    try { const r = await repondreProposition(id, p.id, accepte); poser({ etat: accepte ? 'ok' : 'non', retour: r.message }); if (accepte) void rafraichir(); } catch (e) { poser({ etat: 'erreur', retour: messageErreur(e) }); }
  }
  const idees = [
    ...(peut('compta:read') ? ["Combien j'ai gagné ce mois-ci ?", 'Quel article me rapporte le plus ?'] : []), ...(peut('vente:read') ? ["Combien de ventes aujourd'hui ?", 'Qui me doit de l’argent ?'] : []),
    ...(peut('depense:manage') ? ['Note 5 000 francs de transport payés en espèces'] : []), ...(peut('stock:read') ? ['Que dois-je commander ?'] : []),
  ].slice(0, 5);
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={marges.top + (Platform.OS === 'ios' ? 44 : 56)} style={{ flex: 1, backgroundColor: C.fond }}>
      <Stack.Screen options={{ headerRight: () => bulles.length > 0 && <Pressable hitSlop={12} accessibilityRole="button" accessibilityLabel="Effacer la conversation" onPress={() => setEffacer(true)}><Trash2 size={21} color={C.gris} /></Pressable> }} />
      <Bandeau />
      <ScrollView ref={liste} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" onContentSizeChange={() => { if (bulles.length) liste.current?.scrollToEnd({ animated: true }); }} contentContainerStyle={{ padding: 16, gap: 12, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
        {!bulles.length && <>
          <View style={{ alignItems: 'center', gap: 12, paddingVertical: 16 }}><Image source={require('../../assets/images/icon.png')} style={{ width: 56, height: 56, borderRadius: 16 }} /><T s="titre" style={{ fontSize: 23, lineHeight: 30, textAlign: 'center' }}>Que veux-tu savoir, {nom.split(' ')[0]} ?</T><T s="doux" style={{ textAlign: 'center' }}>Pose une question ou demande d'enregistrer une opération. Rien n'est enregistré sans ton accord.</T></View>
          {idees.map((x) => <Pressable key={x} accessibilityRole="button" disabled={!enLigne} onPress={() => void envoyer(x)} android_ripple={{ color: C.creux }} style={{ backgroundColor: C.surface, borderRadius: 16, padding: 15, overflow: 'hidden', opacity: enLigne ? 1 : 0.5 }}><T s="fort" style={{ fontSize: 15 }}>{x}</T></Pressable>)}
          {rappels.data && <Carte><Bascule label="Résumé chaque matin" detail="Les ventes d'hier, l'argent disponible et ce qui presse, ici à 8 h" value={matin} onChange={(v) => void reglerRappel(id, v).then(() => rappels.relire(), (e) => annoncer(messageErreur(e), 'alerte'))} /></Carte>}
        </>}
        {bulles.map((b, i) => <View key={i} style={{ gap: 10 }}>
          {!!b.content && <View style={{ alignSelf: b.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '88%', backgroundColor: b.role === 'user' ? C.action : C.surface, borderRadius: 18, paddingHorizontal: 15, paddingVertical: 11 }}><T c={b.role === 'user' ? 'surAction' : 'encre'}>{b.content.replace(/\*\*/g, '')}</T></View>}
          {b.propositions?.map((p) => <Carte key={p.id}><T s="h3">{p.titre}</T>{p.lignes.map((l) => <T key={l} s="doux">{l}</T>)}
            {p.etat ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>{p.etat === 'ok' ? <Check size={20} color={C.ok} /> : p.etat !== 'encours' && <CircleX size={20} color={p.etat === 'erreur' ? C.rouge : C.gris} />}<T s="fort" c={p.etat === 'ok' ? 'ok' : p.etat === 'erreur' ? 'rouge' : 'gris'} style={{ flex: 1 }}>{p.retour}</T></View>
              : <Duo><Bouton bloc ton="doux" onClick={() => void trancher(i, p, false)}>Non</Bouton><Bouton bloc Icone={Check} onClick={() => void trancher(i, p, true)}>Enregistrer</Bouton></Duo>}</Carte>)}
        </View>)}
        {charge && <T s="doux">Je regarde tes chiffres…</T>}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end', padding: 12, paddingBottom: marges.bottom + 12, backgroundColor: C.surface, borderTopWidth: 1, borderColor: C.ligneDouce }}>
        <TextInput multiline value={texte} onChangeText={setTexte} editable={enLigne} maxLength={1000} accessibilityLabel="Ta question" placeholder={enLigne ? 'Écris ou dicte ta question' : "L'assistant a besoin d'internet"} placeholderTextColor={C.pale} selectionColor={C.vert} style={{ flex: 1, minHeight: 52, maxHeight: 140, borderRadius: 16, backgroundColor: C.creux, color: C.encre, fontFamily: P.r, fontSize: 16.5, paddingHorizontal: 15, paddingVertical: 14 }} />
        <Bouton Icone={Send} label="Envoyer" disabled={!texte.trim() || charge || !enLigne} onClick={() => void envoyer(texte)} />
      </View>
      {effacer && <Confirmer titre="Effacer la conversation ?" bouton="Effacer" fermer={() => setEffacer(false)} faire={async () => { await effacerAssistant(id); setBulles([]); }}>Les questions et les réponses disparaissent. Ce que tu as enregistré reste.</Confirmer>}
    </KeyboardAvoidingView>
  );
}
