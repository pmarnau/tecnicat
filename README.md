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

El codi és a GitHub; l’app Next.js també necessita executar les rutes de servidor d’`app/api`. GitHub Pages, per si sol, no executa aquestes rutes.

L’allotjament ha de rebre les variables de `.env.example` com a secrets de producció, amb `APP_URL` apuntant a l’URL final. Cal conservar `TOKEN_ENCRYPTION_KEY` per llegir la connexió de Google ja existent. A Google Cloud s’ha d’autoritzar l’URI de retorn del domini publicat. Les invitacions noves utilitzen `APP_URL`.

Les migracions del projecte són a `supabase/migrations`. No s’ha de reinicialitzar la base existent ni executar el seed de demostració sobre les dades reals.

Després de publicar, es poden continuar gestionant les dades des de l’app. Els canvis de disseny o funcions es fan al codi i es publiquen com una versió nova amb el mateix enllaç. No cal donar accés a GitHub o Supabase als entrenadors.

La càrrega inicial separa els gràfics en una descàrrega diferida. La velocitat final depèn també de la connexió i dels serveis; cap configuració gratuïta garanteix temps de resposta zero. Supabase Free pot aturar projectes amb baixa activitat.

Guies: [Google i accessos](docs/CONNECTAR-GOOGLE.md), [verificacions](docs/VERIFICACION.md).
