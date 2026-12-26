// Recopie depuis le site ce que l'application partage avec lui : les appels au serveur, les droits, les catégories.
// Lancer après toute modification de ces fichiers : npm run sync
import { readFileSync, writeFileSync } from 'node:fs';
const ici = (f) => new URL(f, import.meta.url);
const copie = (de, vers) => {
  const s = readFileSync(ici(`../../${de}`), 'utf8').replaceAll('\r\n', '\n')
    .replaceAll("'./http.js'", "'../lib/http'").replace("'@kombi/shared'", "'./money'").replace(/from '(\.[^']+)\.js'/g, "from '$1'");
  writeFileSync(ici(`src/commun/${vers}`), `// COPIE de ${de} : modifier l'original puis lancer « npm run sync ».\n${s}`);
};
copie('apps/web/src/lib/api.ts', 'api.ts');
for (const f of ['authz', 'enums', 'money', 'depenses']) copie(`packages/shared/src/${f}.ts`, `${f}.ts`);
copie('packages/fiscal/src/tva.ts', 'tva.ts');
copie('apps/web/src/lib/periodes.ts', 'periodes.ts');
