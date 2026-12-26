# Kombi, application Android et iPhone

Application native (Expo, React Native). Elle parle au même serveur que le site et garde sur le téléphone les dernières données lues et les saisies faites sans réseau.

## Organisation

- `src/app/` : un fichier par écran. `(tabs)/` contient les cinq onglets du bas.
- `src/composants/kit.tsx` : les briques d'interface, avec les mêmes noms que le kit du site.
- `src/lib/` : session, lecture des données (`donnees.ts`), saisies hors ligne (`file.ts`), carte des écrans (`nav.ts`).
- `src/commun/` : copies de fichiers du site et des paquets partagés. Ne pas les modifier ici : changer l'original puis `npm run sync`.

Le dossier est hors de l'espace pnpm : il a son propre `package-lock.json` et s'installe avec `npm`.

## Travailler dessus

```
npm install
npm run typecheck
npx expo run:android
```

`EXPO_PUBLIC_API` change l'adresse du serveur (par défaut, la production). Pour regarder vite les écrans dans un navigateur : `npx expo export --platform web`.

Sous Windows, le compilateur natif refuse les chemins longs : copier le dossier dans un chemin court (`C:\kb`) et ajouter, dans `android/app/build.gradle`, sous `defaultConfig` : `externalNativeBuild { cmake { arguments "-DCMAKE_OBJECT_PATH_MAX=170" } }`.

## Fabriquer la version Android

1. `npx expo prebuild --platform android --no-install`
2. `cd android` puis `gradlew assembleRelease bundleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a`
3. Signer avec la clé Kombi (`zipalign` puis `apksigner`). La clé est dans `Documents/Impact tech/kombi-android-cle/`, jamais dans le dépôt.

L'action GitHub « Application Android » fait les étapes 1 et 2. À chaque nouvelle version, augmenter `version` et `android.versionCode` dans `app.json`.

## iPhone

L'action GitHub « Application iPhone » compile sur un Mac distant. L'envoi à TestFlight demande un compte Apple Developer et quatre secrets : `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`.

## Ce qui reste sur le site

Bilan, budgets, clôtures, exports comptables, journal et réglages de l'entreprise. L'application y renvoie depuis l'onglet Plus.
