/** Briques d'écran de l'application. Mêmes noms et mêmes usages que le kit du site, dessinées avec des composants natifs. */
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import { Calendar, Check, ChevronDown, CloudOff, Inbox, Search, TriangleAlert, WifiOff, X, type LucideIcon } from 'lucide-react-native';
import { Children, createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  ActivityIndicator, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { rafraichir } from '../lib/donnees';
import { file, jourLocal } from '../lib/file';
import { dateCourte, enDate, MOYENS, nombre, pluriel, STATUTS } from '../lib/format';
import { reseau } from '../lib/http';
import { P, useC, useSombre, type Teinte } from '../lib/theme';

export const vibrer = () => { if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => {}); };
export const vibrerOk = () => { if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };

// ── Texte ──
type StyleTexte = 'corps' | 'doux' | 'petit' | 'fort' | 'titre' | 'h2' | 'h3' | 'montant' | 'gros';
const TAILLES: Record<StyleTexte, TextStyle> = {
  corps: { fontFamily: P.r, fontSize: 16, lineHeight: 23 }, doux: { fontFamily: P.r, fontSize: 15, lineHeight: 21 }, petit: { fontFamily: P.r, fontSize: 13.5, lineHeight: 19 },
  fort: { fontFamily: P.s, fontSize: 16, lineHeight: 22 }, titre: { fontFamily: P.t, fontSize: 28, lineHeight: 34, letterSpacing: -0.6 }, h2: { fontFamily: P.t, fontSize: 18.5, lineHeight: 24, letterSpacing: -0.3 },
  h3: { fontFamily: P.s, fontSize: 16, lineHeight: 22 }, montant: { fontFamily: P.n, fontSize: 16, lineHeight: 22, letterSpacing: -0.3 }, gros: { fontFamily: P.t, fontSize: 36, lineHeight: 44, letterSpacing: -1 },
};
export function T({ s = 'corps', c, style, ...x }: { s?: StyleTexte; c?: Teinte; style?: StyleProp<TextStyle>; children?: ReactNode; numberOfLines?: number; adjustsFontSizeToFit?: boolean; onPress?: () => void; accessibilityRole?: 'header' | 'link' | 'alert' }) {
  const C = useC();
  const entete = s === 'titre' || s === 'h2' || s === 'h3';
  return <Text maxFontSizeMultiplier={1.4} {...(entete && { accessibilityRole: 'header' as const })} {...x} style={[TAILLES[s], { color: C[c ?? (s === 'doux' || s === 'petit' ? 'gris' : 'encre')] }, style]} />;
}
/** Texte ou élément déjà prêt : les deux sont acceptés partout où le site accepte du texte. */
const dire1 = (x: ReactNode, s: StyleTexte, plus?: { c?: Teinte; lignes?: number; style?: StyleProp<TextStyle> }) =>
  typeof x === 'string' || typeof x === 'number' ? <T s={s} c={plus?.c} numberOfLines={plus?.lignes} style={plus?.style}>{x}</T> : x;

// ── Messages brefs ──
let message: { texte: string; ton: 'ok' | 'alerte'; n: number } | null = null;
const abonnes = new Set<() => void>();
const poser = (m: typeof message) => { message = m; for (const f of abonnes) f(); };
let numero = 0;
export const annoncer = (texte: string, ton: 'ok' | 'alerte' = 'ok') => { if (ton === 'ok') vibrerOk(); poser({ texte, ton, n: ++numero }); };
export function Annonces() {
  const C = useC(); const marges = useSafeAreaInsets();
  const m = useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => message, () => message);
  useEffect(() => { if (!m) return; const t = setTimeout(() => { if (message?.n === m.n) poser(null); }, 3200); return () => clearTimeout(t); }, [m]);
  if (!m) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: marges.top + 10, left: 16, right: 16, alignItems: 'center' }}>
      <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: C.encre, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 13, maxWidth: 520, elevation: 8 }}>
        {m.ton === 'ok' ? <Check size={20} color={C.fond} /> : <TriangleAlert size={20} color={C.fond} />}
        <T s="fort" c="fond" style={{ flexShrink: 1, fontSize: 15 }}>{m.texte}</T>
      </View>
    </View>
  );
}

// ── Page ──
export const useLarge = () => useWindowDimensions().width >= 840;
export function Bandeau() {
  const C = useC();
  const enLigne = useSyncExternalStore(reseau.suivre, reseau.lire, reseau.lire);
  const attente = useSyncExternalStore(file.suivre, file.lire, file.lire).filter((s) => !s.erreur).length;
  if (enLigne && !attente) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 9, alignItems: 'center', backgroundColor: C.ambreDoux, paddingHorizontal: 16, paddingVertical: 10 }}>
      <CloudOff size={18} color={C.ambre} />
      <T s="petit" c="ambre" style={{ flex: 1, fontFamily: P.m }}>{enLigne ? 'Envoi en cours' : 'Hors ligne'}{attente > 0 ? `, ${pluriel(attente, 'saisie')} en attente` : ', tu peux continuer à travailler'}</T>
    </View>
  );
}
export function Page({ titre, detail, actions, children, sansTitre }: { titre?: string; detail?: ReactNode; actions?: ReactNode; children: ReactNode; sansTitre?: boolean }) {
  const C = useC(); const marges = useSafeAreaInsets(); const large = useLarge();
  const [tire, setTire] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: C.fond }}>
      <Bandeau />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: marges.bottom + 28, gap: 16, width: '100%', maxWidth: large ? 980 : 720, alignSelf: 'center' }}
        refreshControl={<RefreshControl refreshing={tire} colors={[C.action]} tintColor={C.action} progressBackgroundColor={C.surface} onRefresh={() => { setTire(true); void rafraichir().finally(() => setTire(false)); }} />}>
        {!sansTitre && titre && <View style={{ gap: 4 }}><T s="titre">{titre}</T>{dire1(detail, 'doux')}</View>}
        {actions && <Rang>{actions}</Rang>}
        {children}
      </ScrollView>
    </View>
  );
}
export const Rang = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }, style]}>{children}</View>;
/** Deux colonnes égales. */
export const Duo = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', gap: 12 }}>{Children.map(children, (x) => x ? <View style={{ flex: 1 }}>{x}</View> : null)}</View>;

export function Carte({ titre, action, children, nue }: { titre?: string; action?: ReactNode; children: ReactNode; nue?: boolean }) {
  const C = useC();
  return (
    <View style={{ backgroundColor: C.surface, borderRadius: 20, paddingVertical: nue ? 6 : 16, paddingHorizontal: nue ? 0 : 16, gap: nue ? 0 : 14, overflow: 'hidden' }}>
      {(titre || action) && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, ...(nue && { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 }) }}><T s="h2" style={{ flex: 1 }}>{titre}</T>{action}</View>}
      {children}
    </View>
  );
}
export const Lien = ({ children, onPress }: { children: ReactNode; onPress: () => void }) => <Pressable hitSlop={12} accessibilityRole="button" onPress={onPress}><T s="fort" c="action" style={{ fontSize: 15 }}>{children}</T></Pressable>;

export function Bouton({ children, Icone, charge, ton = 'principal', bloc, petit, disabled, onClick, label }: {
  children?: ReactNode; Icone?: LucideIcon; charge?: boolean; ton?: 'principal' | 'doux' | 'texte' | 'danger' | 'clair'; bloc?: boolean; petit?: boolean; disabled?: boolean; onClick: () => void; label?: string;
}) {
  const C = useC();
  const fond = { principal: C.action, doux: C.creux, texte: 'transparent', danger: C.rouge, clair: '#ffffff1f' }[ton];
  const encre = { principal: C.surAction, doux: C.encre, texte: C.action, danger: C.surface, clair: '#ffffff' }[ton];
  const inerte = disabled || charge;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!inerte, busy: !!charge }} disabled={inerte} onPress={onClick}
      style={({ pressed }) => ({ minHeight: petit ? 44 : 52, paddingHorizontal: children ? (petit ? 14 : 20) : 15, borderRadius: 15, backgroundColor: fond, flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center', opacity: inerte ? 0.45 : pressed ? 0.75 : 1, alignSelf: bloc ? 'stretch' : 'auto' })}>
      {charge ? <ActivityIndicator color={encre} /> : Icone && <Icone size={petit ? 18 : 20} color={encre} />}
      {children && <Text maxFontSizeMultiplier={1.3} numberOfLines={2} style={{ color: encre, fontFamily: P.s, fontSize: petit ? 14.5 : 16, flexShrink: 1, textAlign: 'center' }}>{children}</Text>}
    </Pressable>
  );
}

// ── Saisie ──
export function Champ({ label, aide, children }: { label: string; aide?: ReactNode; children: ReactNode }) {
  return <View style={{ gap: 7 }}><T s="fort" style={{ fontSize: 15 }}>{label}</T>{children}{dire1(aide, 'petit')}</View>;
}
const useCadre = (actif: boolean): ViewStyle => { const C = useC(); return { minHeight: 52, borderRadius: 14, borderWidth: actif ? 2 : 1.5, borderColor: actif ? C.vert : C.ligne, backgroundColor: C.surface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: actif ? 13.5 : 14, gap: 8 }; };
type Entree = Omit<TextInputProps, 'value' | 'onChange' | 'style'> & { label: string; aide?: ReactNode; value: string; onChange: (v: string) => void };
function Saisie({ value, onChange, suffixe, chiffres, ...x }: Omit<Entree, 'label' | 'aide'> & { suffixe?: string; chiffres?: boolean; accessibilityLabel: string }) {
  const C = useC(); const [actif, setActif] = useState(false); const cadre = useCadre(actif);
  return (
    <View style={cadre}>
      <TextInput {...x} value={value} onChangeText={onChange} maxFontSizeMultiplier={1.3} placeholderTextColor={C.pale} selectionColor={C.vert} cursorColor={C.vert} keyboardAppearance={C.fond === '#eef1ec' ? 'light' : 'dark'}
        onFocus={(e) => { setActif(true); x.onFocus?.(e); }} onBlur={(e) => { setActif(false); x.onBlur?.(e); }}
        style={[{ flex: 1, minWidth: 0, minHeight: 48, color: C.encre, fontFamily: chiffres ? P.n : P.r, fontSize: chiffres ? 19 : 16.5, paddingVertical: 10 }, x.multiline && { textAlignVertical: 'top' }, Platform.OS === 'web' && { outlineStyle: 'none' } as never]} />
      {suffixe && <T s="fort" c="gris" style={{ fontSize: 14 }}>{suffixe}</T>}
    </View>
  );
}
export const Texte = ({ label, aide, ...x }: Entree) => <Champ label={label} aide={aide}><Saisie accessibilityLabel={label} {...x} /></Champ>;
/** Entier (quantité ou francs) : pavé numérique, milliers séparés, valeur rendue en chiffres nus. */
export const Entier = ({ label, aide, value, onChange, suffixe, ...x }: Entree & { suffixe?: string }) => (
  <Champ label={label} aide={aide}><Saisie accessibilityLabel={label} chiffres suffixe={suffixe} keyboardType="number-pad" selectTextOnFocus {...x} value={value ? nombre(Number(value)) : value}
    onChange={(v) => onChange(v.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 12))} /></Champ>
);
export const Montant = (p: Entree) => <Entier suffixe="FCFA" {...p} />;

export function Liste({ label, aide, value, onChange, options, disabled }: { label: string; aide?: ReactNode; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; disabled?: boolean }) {
  const C = useC(); const cadre = useCadre(false); const [ouvert, setOuvert] = useState(false);
  return (
    <Champ label={label} aide={aide}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} style={[cadre, disabled && { opacity: 0.6 }]} onPress={() => { Keyboard.dismiss(); setOuvert(true); }}>
        <T style={{ flex: 1, fontSize: 16.5 }}>{options.find((o) => o.value === value)?.label ?? 'Choisir'}</T><ChevronDown size={20} color={C.gris} />
      </Pressable>
      {ouvert && <Feuille titre={label} fermer={() => setOuvert(false)}><Lignes>{options.map((o) => <Ligne key={o.value} titre={o.label} droite={o.value === value ? <Check size={22} color={C.vert} /> : undefined} onClick={() => { onChange(o.value); setOuvert(false); }} />)}</Lignes></Feuille>}
    </Champ>
  );
}
/** Date 'AAAA-MM-JJ' choisie dans le calendrier du téléphone. */
export function DateChamp({ label, aide, value, onChange, max, min, facultatif }: { label: string; aide?: ReactNode; value: string; onChange: (v: string) => void; max?: string; min?: string; facultatif?: boolean }) {
  const C = useC(); const cadre = useCadre(false); const [ouvert, setOuvert] = useState(false);
  const jour = value ? enDate(value.slice(0, 10)) : new Date();
  if (Platform.OS === 'web') return <Texte label={label} aide={aide} value={value} onChange={onChange} />;
  return (
    <Champ label={label} aide={aide}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} style={cadre} onPress={() => { Keyboard.dismiss(); setOuvert(!ouvert); }}>
        <T style={{ flex: 1, fontSize: 16.5 }} c={value ? 'encre' : 'pale'}>{!value ? 'Choisir une date' : value === jourLocal() ? "Aujourd'hui" : dateCourte(value)}</T>
        {value && facultatif ? <Pressable hitSlop={12} accessibilityLabel="Effacer la date" onPress={() => onChange('')}><X size={20} color={C.gris} /></Pressable> : <Calendar size={20} color={C.gris} />}
      </Pressable>
      {ouvert && <DateTimePicker value={jour} mode="date" locale="fr-FR" display={Platform.OS === 'ios' ? 'inline' : 'default'} accentColor={C.action} maximumDate={max ? enDate(max) : undefined} minimumDate={min ? enDate(min) : undefined}
        onChange={(e, d) => { setOuvert(Platform.OS === 'ios' && e.type !== 'dismissed' ? false : false); if (e.type === 'set' && d) onChange(jourLocal(d)); }} />}
    </Champ>
  );
}
export function Bascule({ label, detail, value, onChange }: { label: string; detail?: string; value: boolean; onChange: (v: boolean) => void }) {
  const C = useC();
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label} onPress={() => onChange(!value)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 48 }}>
      <View style={{ flex: 1, gap: 2 }}><T s="fort">{label}</T>{detail && <T s="petit">{detail}</T>}</View>
      <Switch value={value} onValueChange={onChange} importantForAccessibility="no" trackColor={{ true: C.vert, false: C.ligne }} thumbColor="#ffffff" />
    </Pressable>
  );
}
export function Recherche({ value, onChange, placeholder, ...x }: Omit<Entree, 'label' | 'aide'> & { placeholder: string }) {
  const C = useC(); const [actif, setActif] = useState(false); const cadre = useCadre(actif);
  return (
    <View style={[cadre, { flex: 1 }]}>
      <Search size={20} color={C.gris} />
      <TextInput accessibilityLabel={placeholder} placeholder={placeholder} placeholderTextColor={C.pale} value={value} onChangeText={onChange} autoCorrect={false} returnKeyType="search" maxFontSizeMultiplier={1.3}
        {...x} onFocus={() => setActif(true)} onBlur={() => setActif(false)} style={[{ flex: 1, minHeight: 48, color: C.encre, fontFamily: P.r, fontSize: 16 }, Platform.OS === 'web' && { outlineStyle: 'none' } as never]} />
      {!!value && <Pressable hitSlop={12} accessibilityLabel="Effacer" onPress={() => onChange('')}><X size={20} color={C.gris} /></Pressable>}
    </View>
  );
}
export function Onglets<V extends string>({ value, onChange, options, label }: { value: V; onChange: (v: V) => void; options: { value: V; label: string; nb?: number }[]; label: string }) {
  const C = useC();
  const peu = options.length <= 3;
  const boutons = options.map((o) => {
    const choisi = value === o.value;
    return (
      <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: choisi }} onPress={() => { vibrer(); onChange(o.value); }}
        style={{ ...(peu && { flexGrow: 1, flexShrink: 1 }), minHeight: 44, borderRadius: 11, paddingHorizontal: 10, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: choisi ? C.surface : 'transparent' }}>
        <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ fontFamily: P.s, fontSize: 14.5, color: choisi ? C.encre : C.gris }}>{o.label}</Text>
        {!!o.nb && <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: P.n, fontSize: 13, color: C.gris }}>{nombre(o.nb)}</Text>}
      </Pressable>
    );
  });
  const boite: ViewStyle = { backgroundColor: C.creux, borderRadius: 14, padding: 4, flexDirection: 'row' };
  return peu ? <View accessibilityRole="tablist" accessibilityLabel={label} style={boite}>{boutons}</View>
    : <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ borderRadius: 14, flexGrow: 0 }} contentContainerStyle={[boite, { flexGrow: 1 }]}>{boutons}</ScrollView>;
}
export function ChoixMoyen({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const C = useC();
  return (
    <Champ label="Moyen de paiement">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{MOYENS.map((m) => {
        const choisi = value === m.code;
        return (
          <Pressable key={m.code} accessibilityRole="radio" accessibilityState={{ checked: choisi }} onPress={() => { vibrer(); onChange(m.code); }}
            style={{ flexGrow: 1, flexBasis: '45%', minHeight: 52, borderRadius: 14, borderWidth: 2, borderColor: choisi ? C.vert : C.ligne, backgroundColor: choisi ? C.voile : C.surface, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 13 }}>
            <m.Icone size={20} color={C[m.couleur]} /><T s="fort" style={{ fontSize: 15, flexShrink: 1 }}>{m.nom}</T>
          </Pressable>
        );
      })}</View>
    </Champ>
  );
}

// ── Feuille qui monte du bas ──
const DansFeuille = createContext(false);
export function Feuille({ titre, detail, fermer, pied, children }: { titre: string; detail?: ReactNode; fermer: () => void; pied?: ReactNode; children: ReactNode }) {
  const C = useC(); const marges = useSafeAreaInsets(); const { height, width } = useWindowDimensions();
  const tablette = width >= 700;
  return (
    <Modal visible transparent animationType={tablette ? 'fade' : 'slide'} statusBarTranslucent navigationBarTranslucent onRequestClose={fermer} supportedOrientations={['portrait', 'landscape']}>
      <DansFeuille.Provider value>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: tablette ? 'center' : 'flex-end', alignItems: 'center' }}>
          <Pressable accessibilityLabel="Fermer" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,20,14,.55)' }]} onPress={fermer} />
          <View accessibilityViewIsModal style={{ width: '100%', maxWidth: 560, maxHeight: height - marges.top - 24, flexShrink: 1, backgroundColor: C.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, ...(tablette && { borderRadius: 26 }), overflow: 'hidden' }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 18, paddingBottom: 10 }}>
              <View style={{ flex: 1, gap: 2 }}><T s="titre" style={{ fontSize: 22, lineHeight: 28 }}>{titre}</T>{dire1(detail, 'doux')}</View>
              <Pressable accessibilityRole="button" accessibilityLabel="Fermer" hitSlop={10} onPress={fermer} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.creux, alignItems: 'center', justifyContent: 'center' }}><X size={20} color={C.encre} /></Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 18, paddingTop: 8, gap: 18, ...(!pied && { paddingBottom: marges.bottom + 22 }) }}>{children}</ScrollView>
            {pied && <View style={{ gap: 10, paddingHorizontal: 18, paddingTop: 12, paddingBottom: Math.max(marges.bottom, 8) + 10, borderTopWidth: 1, borderColor: C.ligneDouce }}>{pied}</View>}
          </View>
        </KeyboardAvoidingView>
        <Annonces />
      </DansFeuille.Provider>
    </Modal>
  );
}
export function Formulaire({ titre, detail, fermer, valider, bouton, charge, erreur, bloque, danger, children }: {
  titre: string; detail?: ReactNode; fermer: () => void; valider: () => void; bouton: string; charge: boolean; erreur?: string; bloque?: boolean; danger?: boolean; children?: ReactNode;
}) {
  return <Feuille titre={titre} detail={detail} fermer={fermer} pied={<>{erreur ? <Erreur>{erreur}</Erreur> : null}<Bouton bloc charge={charge} disabled={bloque} ton={danger ? 'danger' : 'principal'} onClick={valider}>{bouton}</Bouton></>}>{children}</Feuille>;
}
export function Confirmer({ titre, children, bouton, faire, fermer }: { titre: string; children: string; bouton: string; faire: () => Promise<unknown>; fermer: () => void }) {
  const [charge, setCharge] = useState(false); const [erreur, setErreur] = useState('');
  return <Formulaire titre={titre} fermer={fermer} bouton={bouton} charge={charge} erreur={erreur} danger valider={() => {
    setCharge(true); setErreur('');
    faire().then(fermer, (e: unknown) => { setErreur(e instanceof Error ? e.message : 'Une erreur est survenue'); setCharge(false); });
  }}><T>{children}</T></Formulaire>;
}

// ── États ──
export function Erreur({ children }: { children: ReactNode }) {
  const C = useC();
  return <View accessibilityRole="alert" accessibilityLiveRegion="assertive" style={{ flexDirection: 'row', gap: 10, backgroundColor: C.rougeDoux, borderRadius: 14, padding: 13 }}><TriangleAlert size={20} color={C.rouge} /><T c="rouge" s="fort" style={{ flex: 1, fontSize: 15 }}>{children}</T></View>;
}
export function Info({ children, ambre }: { children: ReactNode; ambre?: boolean }) {
  const C = useC();
  return <View style={{ backgroundColor: ambre ? C.ambreDoux : C.okDoux, borderRadius: 14, padding: 13 }}><T c={ambre ? 'ambre' : 'ok'} style={{ fontSize: 15, fontFamily: P.m }}>{children}</T></View>;
}
export function Vide({ Icone = Inbox, titre, children, action }: { Icone?: LucideIcon; titre: string; children?: ReactNode; action?: ReactNode }) {
  const C = useC();
  return (
    <View style={{ alignItems: 'center', gap: 10, paddingVertical: 26, paddingHorizontal: 20 }}>
      <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: C.creux, alignItems: 'center', justifyContent: 'center' }}><Icone size={26} color={C.gris} /></View>
      <T s="h2" style={{ textAlign: 'center' }}>{titre}</T>{children ? <T s="doux" style={{ textAlign: 'center' }}>{children}</T> : null}{action}
    </View>
  );
}
export function Attente({ lignes = 4 }: { lignes?: number }) {
  const C = useC();
  return <View accessibilityLabel="Chargement" style={{ gap: 10, padding: 12 }}>{Array.from({ length: lignes }, (_, i) => <View key={i} style={{ height: 46, borderRadius: 12, backgroundColor: C.creux, opacity: 1 - i * 0.18 }} />)}</View>;
}
export function Etat<D>({ d, children, lignes }: { d: { data: D | undefined; erreur: string; relire: () => unknown }; children: (data: D) => ReactNode; lignes?: number }) {
  if (d.data !== undefined) return <>{children(d.data)}</>;
  if (d.erreur) return <Vide Icone={WifiOff} titre="Impossible d'afficher ces données" action={<Bouton ton="doux" onClick={() => void d.relire()}>Réessayer</Bouton>}>{d.erreur}</Vide>;
  return <Attente lignes={lignes} />;
}
export function Badge({ ton = 'neutre', children }: { ton?: 'ok' | 'attente' | 'alerte' | 'neutre'; children: ReactNode }) {
  const C = useC();
  const [fond, encre] = { ok: [C.okDoux, C.ok], attente: [C.ambreDoux, C.ambre], alerte: [C.rougeDoux, C.rouge], neutre: [C.creux, C.gris] }[ton] as [string, string];
  return <View style={{ backgroundColor: fond, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' }}><Text maxFontSizeMultiplier={1.3} style={{ color: encre, fontFamily: P.s, fontSize: 12.5 }}>{children}</Text></View>;
}
export function Statut({ code, retard }: { code: string; retard?: boolean }) { const s = retard ? STATUTS.en_retard! : STATUTS[code] ?? { nom: code, ton: 'neutre' as const }; return <Badge ton={s.ton}>{s.nom}</Badge>; }

// ── Lignes ──
const TEINTES = ['#1f7a50', '#a5511b', '#2c6aa8', '#7a4fb0', '#9a3f66', '#0f7575', '#7b6413', '#4d5fb8'];
export function Pastille({ nom, taille = 42 }: { nom: string; taille?: number }) {
  const initiales = nom.trim().split(/\s+/).slice(0, 2).map((m) => m[0]).join('').toUpperCase();
  return <View importantForAccessibility="no-hide-descendants" style={{ width: taille, height: taille, borderRadius: taille * 0.36, backgroundColor: TEINTES[[...nom].reduce((s, l) => s + l.charCodeAt(0), 0) % TEINTES.length], alignItems: 'center', justifyContent: 'center' }}><Text allowFontScaling={false} style={{ color: '#fff', fontFamily: P.s, fontSize: taille * 0.36 }}>{initiales}</Text></View>;
}
export function Rond({ Icone, ton = 'vert', couleur }: { Icone: LucideIcon; ton?: 'vert' | 'rouge' | 'ambre' | 'gris'; couleur?: Teinte }) {
  const C = useC();
  const [fond, encre] = { vert: [C.voile, C.ok], rouge: [C.rougeDoux, C.rouge], ambre: [C.ambreDoux, C.ambre], gris: [C.creux, C.gris] }[ton] as [string, string];
  return <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: fond, alignItems: 'center', justifyContent: 'center' }}><Icone size={20} color={couleur ? C[couleur] : encre} /></View>;
}
/** Dans une feuille, les lignes vont jusqu'aux bords. */
export const Lignes = ({ children }: { children: ReactNode }) => { const dedans = useContext(DansFeuille); return <View style={dedans && { marginHorizontal: -16 }}>{children}</View>; };
export function Ligne({ avant, titre, detail, droite, sousDroite, onClick }: { avant?: ReactNode; titre: ReactNode; detail?: ReactNode; droite?: ReactNode; sousDroite?: ReactNode; onClick?: () => void }) {
  const C = useC();
  const dedans = <>
    {avant}
    <View style={{ flex: 1, gap: 1 }}>{dire1(titre, 'fort', { lignes: 2 })}{detail ? dire1(detail, 'petit', { lignes: 2 }) : null}</View>
    {(droite || sousDroite) ? <View style={{ alignItems: 'flex-end', gap: 3, maxWidth: '52%' }}>{dire1(droite, 'montant')}{sousDroite ? dire1(sousDroite, 'petit', { style: { textAlign: 'right' } }) : null}</View> : null}
  </>;
  const forme: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 11, minHeight: 60 };
  return onClick ? <Pressable accessibilityRole="button" onPress={onClick} android_ripple={{ color: C.creux }} style={({ pressed }) => [forme, pressed && Platform.OS === 'ios' && { backgroundColor: C.doux }]}>{dedans}</Pressable> : <View style={forme}>{dedans}</View>;
}
export function Jour({ children, droite }: { children: ReactNode; droite?: string }) {
  return <View style={{ flexDirection: 'row', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 }}><T s="petit" style={{ flex: 1, fontFamily: P.s }}>{children}</T>{droite && <T s="petit" style={{ fontFamily: P.n }}>{droite}</T>}</View>;
}
export function Chiffre({ nom, valeur, ton, detail }: { nom: string; valeur: string; ton?: 'ok' | 'alerte' | 'attente' | false; detail?: ReactNode }) {
  const C = useC(); const dedans = useContext(DansFeuille);
  return (
    <View style={{ flexGrow: 1, flexBasis: '44%', backgroundColor: dedans ? C.doux : C.surface, borderRadius: 18, padding: 15, gap: 3 }}>
      <T s="petit">{nom}</T><T s="h2" c={ton === 'ok' ? 'ok' : ton === 'alerte' ? 'rouge' : ton === 'attente' ? 'ambre' : 'encre'} numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 20 }}>{valeur}</T>{detail ? dire1(detail, 'petit') : null}
    </View>
  );
}
export const Chiffres = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{children}</View>;
export function Fiche({ lignes }: { lignes: ([string, ReactNode] | false | null | undefined | '' | 0)[] }) {
  const C = useC(); const l = lignes.filter((x): x is [string, ReactNode] => !!x);
  return <View>{l.map(([a, b], i) => <View key={a} style={{ flexDirection: 'row', gap: 14, justifyContent: 'space-between', alignItems: 'center', paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderColor: C.ligneDouce }}><T s="doux">{a}</T><View style={{ flexShrink: 1 }}>{dire1(b, 'montant', { style: { textAlign: 'right' } })}</View></View>)}</View>;
}
export const Total = ({ nom, valeur }: { nom: string; valeur: string }) => <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}><T s="fort">{nom}</T><T s="h2" style={{ fontSize: 23, lineHeight: 30 }}>{valeur}</T></View>;
/** Bandeau vert foncé des chiffres qui comptent. */
export function Vedette({ nom, valeur, detail, children }: { nom: string; valeur: string; detail?: string; children?: ReactNode }) {
  const nuit = useSombre();
  return (
    <View style={{ backgroundColor: nuit ? '#17392b' : '#0f2a1f', borderRadius: 24, padding: 20, gap: 4 }}>
      <Text maxFontSizeMultiplier={1.3} style={{ color: '#bfd3c7', fontFamily: P.m, fontSize: 15 }}>{nom}</Text>
      <Text maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit style={[TAILLES.gros, { color: '#fff' }]}>{valeur}</Text>
      {!!detail && <Text maxFontSizeMultiplier={1.3} style={{ color: '#bfd3c7', fontFamily: P.r, fontSize: 14.5, lineHeight: 20 }}>{detail}</Text>}
      {children && <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>{children}</View>}
    </View>
  );
}
/** Barres horizontales : nom, montant, part. */
export function Classement({ data, max = 8, sansPart, ouvrir }: { data: { cle: string; nom: string; valeur: number }[]; max?: number; sansPart?: boolean; ouvrir?: (cle: string) => void }) {
  const C = useC(); const haut = Math.max(1, ...data.map((d) => d.valeur)); const total = data.reduce((s, d) => s + Math.max(0, d.valeur), 0) || 1;
  return <View style={{ gap: 14 }}>{data.slice(0, max).map((d) => (
    <Pressable key={d.cle} disabled={!ouvrir} onPress={() => ouvrir?.(d.cle)} style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}><T s="fort" style={{ flex: 1, fontSize: 15 }}>{d.nom}</T><T s="montant" style={{ fontSize: 15 }}>{nombre(d.valeur)}</T>{!sansPart && <T s="petit" style={{ width: 42, textAlign: 'right' }}>{Math.round((Math.max(0, d.valeur) / total) * 100)} %</T>}</View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: C.creux }}><View style={{ height: 8, borderRadius: 4, backgroundColor: C.vert, width: `${Math.max(1, (d.valeur / haut) * 100)}%` }} /></View>
    </Pressable>
  ))}</View>;
}
