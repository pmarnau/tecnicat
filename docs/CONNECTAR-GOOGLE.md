# Connectar el Google Forms i el seu full de respostes

L’aplicació local encara és una vista amb dades fictícies. No hi ha credencials de Google ni Supabase configurades. No s’ha fet cap connexió real.

## 1. Preparar la base de dades

Cal un projecte Supabase nou, aplicar les migracions del repositori i crear el primer usuari administrador. El procediment és al README. La connexió a Google es farà després d’iniciar sessió com a administrador; no cal activar l’inici de sessió amb Google de Supabase si s’entra amb correu i contrasenya.

## 2. Crear l’accés de Google una sola vegada

1. Obre [Google Cloud Console](https://console.cloud.google.com/) i crea un projecte, per exemple «Pista tecnificacions».
2. A la biblioteca d’API activa **Google Drive API**, **Google Sheets API** i **Google Forms API**.
3. Configura Google Auth Platform: nom de l’aplicació, correu de suport i audiència. Si és externa i encara està en proves, afegeix el teu correu de Google als usuaris de prova.
4. Crea un client OAuth de tipus **Aplicació web**.
5. A les URI de redirecció autoritzades afegeix exactament:

   `http://127.0.0.1:3000/api/google/callback`

6. Desa l’ID i el secret del client. S’introdueixen al servidor, no al full ni a la pantalla de les participants. No els comparteixis pel xat.

Les opcions i l’ordre exacte de la consola poden canviar. La referència oficial és [OAuth per a aplicacions web](https://developers.google.com/identity/protocols/oauth2/web-server).

## 3. Configurar el servidor local

Copia `.env.example` a `.env.local` i configura:

| Variable                             | Contingut                                                                   |
| ------------------------------------ | --------------------------------------------------------------------------- |
| NEXT_PUBLIC_SUPABASE_URL             | URL del projecte Supabase                                                   |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Clau pública del projecte                                                   |
| SUPABASE_SERVICE_ROLE_KEY            | Clau secreta de servidor de Supabase                                        |
| APP_URL                              | `http://127.0.0.1:3000`                                                     |
| GOOGLE_CLIENT_ID                     | ID OAuth de Google                                                          |
| GOOGLE_CLIENT_SECRET                 | Secret OAuth de Google                                                      |
| TOKEN_ENCRYPTION_KEY                 | 32 bytes aleatoris codificats en base64, per xifrar la credencial de Google |

Reinicia el servidor després de configurar les variables. No guardis `.env.local` a GitHub. Si prefereixes fer servir localhost, fes servir `http://localhost:3000` tant a APP_URL com a la URI de retorn de Google: han de coincidir exactament amb l’adreça que obres al navegador.

## 4. Connectar el teu compte des de Pista

1. Entra a l’app amb el compte administrador.
2. Tria una tecnificació a l’esquerra i obre **Google i importacions**.
3. Prem **Connectar un compte de Google**, tria el compte que té accés al formulari i al full, i accepta els permisos de lectura.
4. Selecciona els recursos des d’Explorar Drive, o copia els seus identificadors. L’ID del formulari és el del seu enllaç d’edició (`/forms/d/ID/edit`), no el codi públic `/forms/d/e/.../viewform`.
5. Prem **Llegir Google Forms**. S’obtindrà el full vinculat i es mostraran els identificadors de les preguntes.
6. A la correspondència, posa `_responseId` com a identificador estable i assigna Nom, Club i la resta als codis de les preguntes. Aquest mètode llegeix directament les respostes originals de Forms i conserva el Google Sheets existent sense modificar-lo.
7. Desa la vinculació i prem **Sincronitzar ara**. Comprova que apareguin les participants i la data de l’última importació.

També es pot llegir directament el Sheets, però necessita una columna d’identificador realment estable. No utilitzis el número de fila ni una marca temporal que canviï en editar una resposta. Forms proporciona responseId i evita aquest problema sense afegir columnes al full.

## 5. Actualització automàtica i límits reals

- Mentre un administrador tingui **aquesta tecnificació oberta, en una pestanya visible i amb connexió**, l’app consulta Google cada 30 segons. Les peticions no se solapen dins d’aquesta pestanya. Les importacions automàtiques molt properes d’altres dispositius s’ometen si ja hi ha hagut una sincronització recent.
- Quan es desa una inscripció, Supabase Realtime distribueix els canvis als altres dispositius autoritzats. Perquè també arribin noves inscripcions en un dispositiu de recepció cal que un administrador mantingui la sincronització oberta, o configurar la feina programada al servidor.
- Amb la pestanya oculta, sense xarxa, amb l’actualització desmarcada, sense administrador o amb el servidor local aturat, aquesta consulta automàtica no funciona. Els intents es reprenen en les consultes següents quan tornen les condicions adequades. Els esdeveniments arxivats, cancel·lats o finalitzats no es consulten automàticament.
- Amb l’app tancada, el cron existent pot importar cada hora si s’ha configurat a l’allotjament. No està actiu en aquesta vista local.
- **No és temps real instantani de Google.** Per rebre notificacions automàtiques de Drive sense sondeig cal un receptor HTTPS públic i canals de notificació amb renovació. No s’han desplegat ni implementat aquests webhooks. [Documentació oficial](https://developers.google.com/workspace/drive/api/guides/push).
- El temps d’aparició també depèn del que trigui Google a fer visible la nova resposta i del temps d’importació.
- En el mode extern de proves, els permisos i la durada de les credencials de Google poden ser temporals; la posada en producció pot exigir verificació de l’aplicació. Qualsevol error de Google es mostra i no es presenta com una sincronització correcta.

No s’alteren cobraments ni absències en reimportar. Una absència és una anotació independent: no cancel·la la inscripció, no elimina cap deute i no genera una devolució.


## Donar accés a un entrenador
A TECNICAT, entra a Configuració, marca les tecnificacions i prem Generar enllaç d’invitació. Copia l’enllaç privat i comparteix-lo només amb l’entrenador corresponent. No has de posar cap correu.
L’entrenador obre l’enllaç, escriu el seu nom i cognoms i prem Entrar. No necessita correu ni contrasenya. El nom identifica la persona a l’historial; l’enllaç privat és el que autoritza l’accés.
Cada enllaç queda vinculat al primer entrenador que l’utilitza i es pot tornar a fer servir amb el mateix nom mentre sigui vigent (7 dies des de la creació). La sessió es manté al navegador. Si ha caducat i cal tornar a iniciar sessió, genera una invitació nova. Les invitacions ja utilitzades amb contrasenya abans d’aquest canvi no es converteixen retroactivament en accessos sense contrasenya.
Des de la llista d’entrenadors pots canviar les tecnificacions o retirar-ne tot l’accés. El nom sol, sense l’enllaç, no permet entrar en cap compte. No es comparteixen comptes de Supabase ni de Google.
Per al desplegament, configura APP_URL amb el domini públic i crea invitacions noves; un enllaç que apunta a localhost/127.0.0.1 no és accessible des d’un altre ordinador.
