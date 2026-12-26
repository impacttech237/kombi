import { router } from 'expo-router';
import { Page } from '../composants/kit';
import { NouvelleEntreprise } from '../composants/NouvelleEntreprise';
export default function Ecran() { return <Page><NouvelleEntreprise fini={() => router.dismissTo('/')} /></Page>; }
