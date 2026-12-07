# TECNICAT

Aplicació privada de gestió de tecnificacions de patinatge, amb una interfície específica per a mòbil.

## Funcions

- Inscripcions des de Google Forms/Sheets, Excel o CSV; ordre d’arribada, filtres i totes les columnes originals.
- Pagaments, descomptes, despeses, balanços i anotacions de canvi aportat.
- Horaris en imatge, enllaç de Linktree i PDF informatiu per tecnificació.
- Invitacions privades per als entrenadors: només lectura de les tecnificacions assignades, sense contrasenya; registre d’accessos i permisos.
- Supabase Auth, PostgreSQL, Realtime i fitxers privats. Les dades es desen a Supabase, no al repositori.

## Desenvolupament

Node.js 22 o superior i pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm dev
```

Configura les variables de `.env.local` amb el projecte corresponent. No pugis mai aquest fitxer a GitHub. Les claus de servidor, Google i xifratge no poden portar el prefix `NEXT_PUBLIC_`.

```sh
pnpm typecheck
pnpm test
pnpm build
```

## Publicació i actualitzacions

La interfície es publica a GitHub Pages: `https://pmarnau.github.io/tecnicat/`. El servidor privat és la funció Supabase `tecnicat-api`, generada a partir de les rutes de l’app. El desenvolupament local de Next.js manté les rutes i la comprovació de sessió originals.

```sh
pnpm build:pages  # genera .pages-out, sense claus de servidor
pnpm build:edge   # genera supabase/functions/tecnicat-api
```

Un canvi a `main` inicia la comprovació i publicació automàtica de la interfície mitjançant GitHub Actions. Els canvis del servidor també s’han de desplegar a Supabase; la publicació de Pages no els desplega automàticament. Les dades existents no es reinicialitzen.

`public-config.json` només conté la URL i clau publicable de Supabase i les adreces públiques de l’app. Les credencials de Google, la clau de xifratge i la configuració de servidor es mantenen xifrades a Supabase Vault, accessibles únicament al servidor. Mai s’han d’afegir a aquest fitxer ni al repositori.

La connexió de Google requereix autoritzar a Google Cloud el retorn `https://ytmieczvvifgvzxvneki.supabase.co/functions/v1/tecnicat-api/api/google/callback`. Es conserva la clau de xifratge dels tokens existents. Les invitacions utilitzen el domini públic i el subdirectori de Pages.

Es poden continuar gestionant les dades des de l’app. Els canvis de disseny o funcions es fan al codi i es publiquen amb el mateix enllaç. No cal donar accés a GitHub o Supabase als entrenadors.

La càrrega inicial és estàtica i separa els gràfics en una descàrrega diferida. La velocitat final depèn de la connexió i dels serveis; cap configuració gratuïta garanteix temps de resposta zero. Supabase Free pot aturar projectes amb baixa activitat.

Guies: [Google i accessos](docs/CONNECTAR-GOOGLE.md), [verificacions](docs/VERIFICACION.md).
