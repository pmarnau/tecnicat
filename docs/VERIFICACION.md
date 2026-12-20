# Verificación de la entrega — 4 de diciembre de 2026

## Compilación y tipos

`pnpm typecheck`: correcto. `pnpm build`: correcto, Next.js 16.5.0, rutas de aplicación y proxy generados; sin credenciales externas. La compilación no valida recursos alojados.

## Cálculos

Pruebas de importes exactos en céntimos, tarifas fijas/sesión/día/modalidad, descuentos, gratuidad, ajustes con motivo, estados de pago, devoluciones, cancelaciones, caja frente a devengo y división por cero: correctas.

## Importación

Validación de CSV con delimitadores coma/punto y coma, XLSX real, neutralización de fórmulas exportadas, unidades, identidad estable al editar/reordenar, respuestas de Forms, reimportación conservando pagos y asistencia, snapshot de tarifas, rollback del lote por aforo: correctas localmente. La importación y la sincronización con respuestas reales siguen pendientes; la conexión OAuth y la lectura de metadatos de Drive se verificaron el 5 de diciembre de 2026 (véase actualización).

## Idempotencia y permisos SQL

Migraciones ejecutadas en PGlite. Pruebas sobre las funciones SQL y políticas RLS: reintento con mismo UUID sin duplicar; rechazo de UUID con otro payload; bloqueo de sobrecobros; prohibición de escritura directa del ledger; aislamiento de otra organización; entrenador sin contactos/importes; recepción sin devoluciones ni gastos; tokens Google inaccesibles; roles acotados a organización; cierre, anonimización y permisos de justificantes: correctas.

## Concurrencia real

La prueba `tests/database.integration.ts` está implementada para dos clientes Supabase independientes. En esta entrega se ha ejecutado sin credenciales y **se ha omitido (SKIP)**. Los bloqueos e idempotencia se han probado funcionalmente en PGlite, que no reproduce conexiones PostgreSQL independientes: no se acredita una prueba concurrente de producción.

## Navegador

La versión de producción arrancó localmente. Se comprobaron navegación, búsqueda y recepción responsive. Se corrigió el menú móvil superpuesto; en la comprobación final ya no aparecía en recepción. Cambio de efectivo comprobado visualmente: 35 € de deuda, 50 € entregados, 15 € de cambio. La vista utilizó exclusivamente datos ficticios y no confirmó movimientos externos.

## Dependencias

`pnpm audit --prod --json`: cero avisos en el momento de la comprobación. Se retiró Zod no usado y se fijó uuid 11.1.1 en ExcelJS mediante override. Se ejecutó una prueba de escritura/lectura XLSX con esa resolución de dependencias.

## Resultado de la batería

28 pruebas locales aprobadas, cero fallos. Prueba independiente de concurrencia: una omitida. Las comprobaciones remotas posteriores se detallan en la actualización siguiente. Siguen pendientes los advisors remotos, la sincronización de respuestas reales, las pruebas de Storage/Realtime entre dispositivos, cron desplegado y restauración de backups.

## Actualització de connexions reals — 5 de desembre de 2026

- Supabase de Tecnificació: inici de sessió amb correu i contrasenya, rol administrador, creació i persistència després de recarregar d’una tecnificació tècnica sense participants ni moviments. Aquesta tecnificació s’ha arxivat.
- Google Cloud: client OAuth web «Tecnificacions», retorn local a `http://127.0.0.1:3000/api/google/callback`, API de Drive, Sheets i Forms activades. L’aplicació de consentiment continua en mode de proves.
- El titular ha autoritzat els quatre permisos de només lectura amb el compte artisticskatingcamp. El callback ha tornat a l’app amb `google=connected`.
- «Explorar Drive» de l’app ha retornat fitxers reals del compte. Això verifica l’intercanvi OAuth, la persistència i recuperació del token xifrat, la renovació de l’accés i la lectura de metadades de Drive. No s’han copiat noms de participants en aquesta documentació.
- Les credencials es desen a `.env.local`, ignorat per Git i amb permisos 0600. No s’ha publicat el repositori ni desplegat l’app.
- Encara no s’ha vinculat un full a una tecnificació real ni importat cap inscripció de Google. No es declara verificada la lectura de respostes de Forms/Sheets, la sincronització periòdica ni les altres integracions pendents.

## Guia de vinculació dins de l’app

La pestanya «Google i importacions» presenta quatre passos en català, cercador entre els fitxers carregats, tipus de fitxer i opcions tècniques plegades. Amb el formulari de Nadal s’ha verificat la consulta real de l’estructura del formulari i la presentació de les preguntes als desplegables. Aquesta consulta no ha llegit ni importat respostes. La selecció ha quedat només al formulari local, sense desar cap vinculació al registre de prova. TypeScript correcte i 28 proves locals aprovades després dels canvis. La primera importació i la sincronització de respostes continuen pendents.

## Reconeixement automàtic del model habitual

El full de respostes de Nadal ha passat la comprovació real de capçaleres per l’API de Sheets, sense llegir les files de participants en aquesta comprovació. El model compartit reconeix les columnes de les còpies del formulari per títol, també en importar CSV/XLSX. Per a Sheets s’utilitza la marca temporal immutable com a identitat de resposta dins de l’origen de la tecnificació; si és buida o duplicada, s’atura tot el lot. Per a Forms s’utilitza responseId i es tornen a resoldre els codis de pregunta a partir dels títols. La documentació, el contacte, les observacions de salut i les autoritzacions s’inclouen només al registre de dades sensibles, protegit pels permisos existents. No es declara feta la primera importació real.

31 proves locals aprovades, incloent-hi còpies de Forms, columnes reordenades, identitat en editar el nom, dades privades i rebuig de models incomplets o ambigus.

## Assistent visual d’importació

La pantalla es redueix a tres etapes: triar el fitxer, comprovar i resultat. Google Drive i Excel/CSV local comparteixen el mateix procés. La comprovació de Google valida les files al servidor i retorna només el recompte; no desa participants ni modifica la vinculació. La pantalla real de Nadal ha mostrat 27 inscripcions i la destinació correcta, abans de confirmar la importació. També s’ha revisat la confirmació en pantalla petita: botons visibles i contingut sense desbordament horitzontal. No s’ha premut el botó final en aquesta verificació. El recompte pot canviar entre la comprovació i la importació perquè es torna a llegir i validar el fitxer en confirmar.

## Inscripcions amb les columnes del full original

La importació conserva, al registre privat, les capçaleres originals, l’ordre i el valor de totes les columnes (també les preguntes no previstes pel model). La vista completa d’administració les representa amb capçalera fixa, desplaçament horitzontal, distintius de nivell i autoritzacions i enllaços a les fitxes de Drive. Recepció i entrenadors continuen sense accés a les dades sensibles mitjançant les polítiques existents. En confirmar una importació, primer es recarreguen les dades de Supabase i després s’obre Inscripcions sense filtres previs.

Comprovació de TypeScript i 32 proves locals aprovades, incloent-hi conservació de totes les columnes i de l’ordre només al registre privat. Revisada al navegador la vista buida i la càrrega de dades privades sense errors; no s’ha executat una importació real addicional ni es declara verificada la representació de files reals en aquesta iteració.

## Importacio real de Nadal i sincronitzacio automatica

El bloqueig provenia del registre reanomenat com a Nadal, que conservava archived=true del registre de prova. S'ha recuperat des de l'editor, mantenint preus i configuracio. Les API ara expliquen en catala els bloquejos per arxiu, finalitzacio, cancel.lacio o anonimitzacio; no s'han retirat aquestes proteccions.

Seleccionar el fitxer inicia validacio, vinculacio i importacio i obre Inscripcions en acabar. Importacio real autoritzada completada: 27 inscripcions, 16 columnes originals i columna d'absencia. Sense errors de carrega privada, sense crear cobraments ni enviar comunicacions.

Consulta automatica posterior observada sense premer botons: ultima actualitzacio d'11:47:48 a 11:48:32 del 5 de desembre de 2026 (hora local). Acredita consulta periodica i actualitzacio local; no es una notificacio push ni una prova entre dos dispositius. S'executa cada 30 segons amb la tecnificacio oberta, l'app visible i xarxa. TypeScript correcte i 32 proves locals aprovades.

## Descomptes individuals als pagaments

Migracio participant_discounts aplicada a Supabase: desglossament persistent de germans, club i altres imports, amb funcio SQL exclusiva d'administracio. Els canvis bloquegen la tecnificacio i la inscripcio igual que els cobraments, comproven la caixa i el saldo ja cobrat i registren auditoria. Els reintents assignen imports absoluts i no acumulen el descompte. Reimportar des de Google conserva el descompte individual.

Columna Descompte a Pagaments i formulari numeric amb total recalculat. Confirmat pel titular: la regla de club actual es de 15 EUR nomes per al CPA Sant Julia de Vilatorta. La regla de germans continua a zero fins que el titular en decideixi l'import per a aquesta tecnificacio; hi ha acces directe a configurar els imports des de Pagaments. No s'han aplicat descomptes a participants reals sense identificar qui hi te dret.

37 proves aprovades, incloent combinacio de categories, reintents sense duplicacio, conservacio en reimportar, denegacio a recepcio i proteccio d'imports cobrats. Prova real SQL amb registre fictici dins d'una transaccio revertida: 6500 - 1500 = 5000 centims. Revisada la mateixa previsualitzacio al navegador sense desar el descompte de cap participant real.

## Ordre compartit entre pestanyes

Migracio registration_arrival_order aplicada. La consulta nomes retorna identificador i metadades d'ordre, amb comprovacio de tecnificacio assignada/organitzacio. Pagaments i recepcio fan servir el mateix ordre d'arribada que Inscripcions. Cada canvi de pestanya, tecnificacio o mode restaura l'ordre d'arribada i neteja els filtres; mentre es consulta un llistat es poden aplicar altres ordres i filtres, i Netejar filtres els retira.

Verificat al navegador amb 27 participants: mateixa sequencia a Inscripcions, Pagaments i recepcio, restauracio despres d'ordenar per nivell i boto de neteja. 38 proves locals aprovades, inclosa la denegacio de metadades d'ordre a una altra organitzacio i absencia de dades privades en el resultat. L'app local s'ha tornat a engegar despres de la pausa.

## Simplificacio visual i repartiment entre tres tecnics

Retirats el boto rapid de club de 15 EUR (es conserva el camp numeric), el selector de columna Club i el bloc explicatiu de descomptes. Files de les taules compactades, amb una reduccio addicional a Inscripcions. Les targetes economiques afegeixen despeses previstes amb referencia a les reals i benefici previst per tecnic: (ingressos previstos - despeses previstes) / 3. Es una estimacio de repartiment igual, no un pagament registrat.

Verificat al navegador: ingressos previstos 1620 EUR, despeses previstes 51 EUR i benefici previst per cadascun dels tres tecnics de 523 EUR. Confirmada l'absencia del selector Club, del bloc explicatiu i del boto rapid de 15 EUR. No s'han alterat descomptes ni cobraments amb aquests canvis visuals.

## Equip configurable i distribucio coherent

El benefici individual deixa de dividir-se per un nombre fix: fa servir Nombre d'entrenadors de la tecnificacio. El camp es numeric, entre 1 i 100, i es normalitza en desar. Compatibilitat amb llistes de noms preexistents; si no es pot determinar el nombre, no es mostra un benefici individual inventat. Proves de repartiment amb 2 i 3 tecnics, perdues i valor absent.

Sis targetes quadrades iguals en una sola fila, amb desplacament horitzontal en pantalles estretes. Verificat al navegador: sis quadrats de 199x199 pixels, mateixa coordenada vertical de totes les targetes i dels imports. El camp de Nadal mostra 3 entrenadors. Unificat espaiat dels grups d'accions, eines de taula, formularis i dialogs; revisades Pagaments, Despeses i Balanc. TypeScript correcte i 40 proves aprovades. No s'ha canviat el nombre d'entrenadors ni cap dada comptable a Supabase durant la revisio visual.

## Revisio conjunta de formularis, despeses, importacio i balancos

Despeses presenta Concepte, Data, Categoria, Quantitat i Metode. La data nova es la de la tecnificacio; en editar es conserva la data del registre. S'han retirat Proveidor, Real i Pagat del formulari i la taula. En desar explicitament una despesa, la quantitat unica es registra com a import previst, real i pagat; aquesta simplificacio no altera automaticament registres anteriors. No s'ha desat cap despesa real durant la verificacio.

Editor de tecnificacio: temporada derivada de l'any de Data en desar, sense els camps Temporada, Aforament ni Descripcio. Es conserva internament l'aforament preexistent. Horaris seleccionables cada 15 minuts i durada derivada; el final ha de ser posterior a l'inici el mateix dia. Preu fix i descomptes per categoria/import, amb categories addicionals i multiples descomptes. Els descomptes de germans i club es projecten sobre les regles existents; els altres son opcions individuals disponibles a Pagaments. Es conserven els preus historics de participants ja importades.

Drive obre la llista en premer la targeta Google Drive; retirats el boto redundant de cerca, el text explicatiu seleccionat i el bloc inferior d'ajuda/data. Si falla l'acces, es mostra un enllac per connectar el compte. Retirats CSV de la barra d'eines, el peu Pista i el prefix Google del text d'estat; la sincronitzacio continua activa.

Balancos amb icones, colors per concepte, targetes diferenciades i llegenda al grafic general. Columna Benefici per persona al balanc general calculada amb el resultat economic de la fila i el nombre d'entrenadors de cada tecnificacio. La targeta individual continua indicant explicitament benefici PREVIST, amb despeses previstes. Caixa substitueix el titol llarg, sense la formula textual, amb tancament/PDF/Excel a la mateixa fila.

Verificat al navegador: data de Nadal 2026-12-22, durada de 10 a 9 hores en editar temporalment el final, dues files de descompte amb una categoria nova, Drive retorna 30 fitxers amb un clic, quatre barres al grafic general, nova columna de benefici i mateixa coordenada vertical dels tres botons de Caixa. Canvis temporals de l'editor descartats; cap importacio, tancament ni cobrament executat. TypeScript correcte i 41 proves aprovades.

## TECNICAT i simplificacio de controls

Nom visible i titol de la web canviats a TECNICAT, tambe a l'acces i als informes PDF. Retirats els distintius Espai privat/P, el titol redundant de la llista de tecnificacions, el requadre Pendent del pagament, els botons rapids d'efectiu, l'explicacio de cua local i els textos/badge redundants del roster. El comptador principal indica inscripcions. Es mantenen els controls de saldo, permisos i reintents del servidor.

Sincronitzacio Google cada 60000 ms amb l'app visible i connexio activa; l'API evita repetir consultes automatiques amb menys de 55000 ms. La recepcio de canvis de cobraments per Supabase Realtime no es retarda amb aquest canvi.

Configuracio: quatre accions de permisos en un mateix grup, historial plegat amb details/summary i instruccions tecniques retirades. Caixa: tres camps a la mateixa fila en escriptori, disposicio vertical en mobil. Verificat al navegador el nom, el text cada minut, l'absencia de controls retirats, l'historial inicialment plegat i la mateixa coordenada vertical dels tres camps de Caixa. No s'han confirmat cobraments, canviat permisos ni tancat cap caixa durant aquestes proves.


### 2026-12-05 — Importació flexible
- Camps de contacte opcionals; reconeixement català/castellà/anglès i conservació de totes les columnes, incloses capçaleres buides o repetides amb noms diferenciats.
- Full real «Inscripción 3a Tecnificación (respuestas)» importat a estiu 2025: 50 inscripcions, 16 columnes originals. Reimportació comprovada: continua en 50, sense errors visibles.
- Identitat: conserva marca temporal/responseId quan existeixen; alternativament document. Sense identificador disponible, empremta del contingut amb ocurrència per files idèntiques. En aquest últim cas una fila modificada es considera nova; no es pot garantir la conciliació d’edicions sense identificador estable. Noms absents mostren «Inscripció N».
- 42 proves automatitzades i TypeScript correctes; no s’han publicat canvis a GitHub.


### 2026-12-05 — Caixa editable i baixes d’inscripcions
- Migració `20261205152112_editable_cash_and_registration_removal.sql` aplicada al projecte Tecnificació. Les noves funcions exigeixen administració de la mateixa organització; marques d’exclusió i tancaments anteriors romanen en taules privades amb RLS i sense permisos de lectura del client.
- Caixa: només import inicial editable i saldo automàtic inicial + cobraments nets en efectiu − despeses pagades en efectiu. Desar arxiva el tancament anterior i reactiva els moviments; no elimina l’historial. Retirats els botons de PDF i Excel de Caixa.
- Verificat a la web real: 26 € inicials conservats i 50 botons de pagament habilitats; formulari de cobrament obert i tancat sense registrar moviments.
- Clic dret en inscripcions/pagaments obre «Eliminar de l’app…» i una confirmació explícita. No s’ha eliminat cap participant real durant les proves. L’exclusió per empremta estable evita reimportar la fila; el Drive no s’escriu. Si hi ha pagaments, es conserva el registre comptable desvinculat del nom; sense pagaments s’elimina la inscripció i les dades privades.
- Una lectura completa reeixida del full marca les files absents com a baixes i les amaga del llistat. Si reapareixen al Drive es recuperen amb els mateixos imports i pagaments. Errors de lectura o lots invàlids no apliquen baixes. L’actualització es consulta cada minut amb la tecnificació oberta; el cron preparat usa el mateix mecanisme però no s’ha desplegat.
- Les files completament buides s’ometen. Lectura automàtica de totes les columnes fins a 5001 respostes per detectar i rebutjar fulls que superen el límit de 5000; no conciliar una lectura truncada.
- Proves PostgreSQL amb dades fictícies: reobertura, exclusió de files amb/sense pagaments, reimportació, baixes i recuperació del Drive, aïllament entre organitzacions i denegació a recepció. No s’ha esborrat cap fila del Drive per provar-ho en producció.

- Verificació final al navegador: reimportació amb el nou mecanisme sense errors, 16 columnes originals i 45 files amb contingut. Cinc files completament buides de l’anterior importació queden fora del llistat; el Drive roman intacte.


### 2026-12-05 — Cobraments per sobre del preu
- Migració `20261205153349_allow_payment_overpayments.sql` aplicada al Supabase Tecnificació. Eliminat el límit respecte del preu pendent; conservats permisos, bloqueig per esdeveniment, idempotència, prohibició d’import zero i devolucions superiors al cobrat.
- Prova al Supabase real amb participant fictícia i transacció revertida: 80 € sobre un preu de 70 €, reintent amb la mateixa clau produeix un sol moviment. Cap moviment de prova ha quedat desat.
- Els excessos es mostren sota Abonat com «… de més». No es modifica el preu original de la inscripció.
- L’avís de pendents explica que encara no compten com a cobrats i identifica les participants en lloc dels codis d’intent. Botó «Tornar a intentar els cobraments» i errors etiquetats com a últim intent.
- Els dos intents reals pendents (80 € i 70 €) no s’han sincronitzat ni descartat durant la correcció. S’ha retirat només l’avís global antic.
- TypeScript i les 46 proves correctes, inclòs sobrepagament amb reintent idempotent i límits de devolució.


### 2026-12-05 — Entrenadors només de lectura
- Migració `20261205155334_readonly_coach_access.sql` aplicada amb el complement Supabase al projecte Tecnificació, compte pmarnau. No s’han creat ni assignat comptes reals a tercers.
- Únic rol addicional ofert a Configuració: «Entrenador · Només lectura». L’administrador manté els seus permisos. `manage_member` ja no permet assignar el rol antic de recepció.
- Entrenadors: només pestanyes Inscripcions i Balanç econòmic dels esdeveniments explícitament assignats. Totes les columnes originals de les inscripcions es poden consultar, sense botons d’edició, absències, importació, eliminació o gestió d’accessos.
- Les dades sensibles i el resum econòmic es consulten per funcions de lectura amb comprovació de sessió, organització i assignació; les taules de pagaments, despeses i dades sensibles no s’han obert a lectura directa per a entrenadors. El balanç retorna imports agregats, sense el llibre de moviments ni documents interns.
- `set_attendance` denega entrenadors també a la base de dades. Proves de denegació addicionals: cobraments, canvi de permisos, caixa, importació, eliminació i escriptura directa. Revocar una assignació retira immediatament l’accés de lectura al servidor.
- Verificació remota amb usuari i participant ficticis dins una transacció revertida: lectura completa assignada, balanç correcte, altres esdeveniments ocults i escriptura bloquejada. No queda cap compte ni dada de prova.
- Les 46 proves i TypeScript passen. Revisat l’assessor de seguretat: retirat el permís d’execució del trigger públic `rls_auto_enable` per als clients. Les taules privades sense polítiques són denegació per defecte intencionada; continua l’avís preexistent de protecció de contrasenyes filtrades desactivada.


### 2026-12-05 — Accés d’entrenadors per correu
- Migració `20261205160754_coach_access_by_email.sql` aplicada al projecte Tecnificació. Funcions de gestió per correu només per a administradors, amb validació d’organització i protecció dels comptes administradors. Assignacions múltiples i revocació són transaccionals; no es poden assignar esdeveniments d’una altra organització.
- Configuració substitueix UUID/rol/botons separats per correu, selecció de tecnificacions, Crear invitació i llista d’entrenadors. Canviar tecnificacions o retirar accés no requereix entrar a Supabase.
- Les invitacions utilitzen Supabase Auth `generateLink` real, sense SMTP: es crea l’accés i es retorna un enllaç privat d’un sol ús per compartir manualment. No s’envien correus. L’enllaç exigeix acceptació explícita abans de verificar el token, després permet triar contrasenya; no es consumeix amb un simple GET d’un escàner de correu. Es retira el token de l’adreça al carregar i la pàgina usa no-referrer/noindex. Tokens i claus de servei no es desen a auditoria ni es mostren als entrenadors.
- Les invitacions creades en local només funcionen en aquest ordinador. Després de publicar cal actualitzar APP_URL i generar enllaços nous; no s’ha publicat ni pujat res a GitHub.
- Verificat al navegador real: Configuració carrega la llista sense errors, no hi ha camp UUID, i les caselles habiliten Crear invitació. No s’ha convidat cap entrenador real ni donat accés a participants reals.
- 47 proves locals de càlculs i PostgreSQL: correu vàlid, protecció d’administradors, idempotència de les assignacions, revocació i aïllament. TypeScript correcte.
- Prova Auth real optativa `pnpm test:team-auth`: crea compte fictici sense assignacions ni enviament de correus, accepta token, estableix contrasenya, rebutja reutilització del token, verifica inici de sessió i manca d’accés a dades. Compte i sessions de prova eliminats en finally; prova passada. Aquesta prova valida Supabase Auth; no substitueix una sessió completa de l’entrenador en el navegador.


### 2026-12-05 — Invitacions sense correu i accés amb nom d’usuari
- Migració `20261205162015_username_coach_invitations.sql` aplicada. Configuració només demana tecnificacions: genera un enllaç aleatori de 256 bits, d’un sol ús i amb caducitat de 7 dies. El servidor només desa l’empremta SHA-256; el token viatja al fragment de l’enllaç i s’elimina de l’adreça en carregar la pantalla. Les caselles d’esdeveniments es validen a la base de dades contra l’organització administrada.
- Alta amb nom i cognoms, usuari normalitzat i contrasenya; no es demana correu personal. Supabase Auth real manté la contrasenya i la sessió; utilitza una adreça interna aleatòria que no es mostra ni rep missatges. L’administrador continua entrant amb el seu correu habitual.
- Acceptació transaccional amb bloqueig de la invitació i l’organització: només un compte la pot consumir. Cap rol d’administració es pot convertir ni cap compte d’una altra organització es pot vincular. Un compte existent pot acceptar més invitacions demostrant la seva contrasenya. Perfils i invitacions són privats, amb RLS i sense lectura directa des del client.
- Afegits llistat d’invitacions pendents, anul·lació, entrenadors identificats pel nom d’usuari i canvi/revocació de les tecnificacions. Retirats els textos sobre el funcionament en local de la interfície, sense publicar la web.
- Límit persistent i atòmic d’intents de connexió/acceptació; els identificadors del comptador es desen com HMAC, sense contrasenyes ni tokens en clar. La creació fallida elimina el compte Auth temporal si la invitació no s’ha consumit.
- Prova HTTP real completa a través dels nous endpoints: registre sense correu personal, cookies de sessió, rebuig de reutilització del token, rebuig de contrasenya incorrecta, accés amb usuari i contrasenya, i bloqueig de la gestió d’equip per a un entrenador. Fixture expressament sense cap tecnificació assignada ni accés a dades de menors; compte, sessions, invitació i dades de prova eliminats en acabar (0 comptes restants).
- 49 proves locals i TypeScript passen. Inclouen invitació vàlida, ús únic, revocació, caducitat, aïllament d’organitzacions, permisos de funcions, abús d’intents, assignacions exactes i retirada d’accés. Les proves de l’abast dels esdeveniments utilitzen dades fictícies a PostgreSQL local.
- Verificat al navegador real: cap camp de correu, cap avís sobre localhost i llista d’equip sense errors; seleccionar una tecnificació habilita Generar enllaç d’invitació. No s’ha creat cap invitació per a participants o entrenadors reals.


### 2026-12-05 — Eliminar entrenadors sense assignacions
- Migració `20261205165536_remove_unassigned_coach.sql` aplicada al projecte Tecnificació. Només administradors de la mateixa organització poden eliminar un entrenador, i només si no té cap tecnificació assignada. El bloqueig d’organització és el mateix que el de canvis d’assignacions i acceptació d’invitacions.
- El botó Eliminar només apareix sense assignacions i demana confirmació. Retira el perfil d’usuari i la pertinença a TECNICAT; les sessions obertes perden accés per comprovació de pertinença. La identitat Auth interna es conserva per mantenir referències històriques, sense accés a l’aplicació ni resolució del nom d’usuari eliminat.
- 50 proves i TypeScript passen. Provat rebuig amb assignacions, d’un altre administrador d’organització, d’un entrenador i de l’eliminació del mateix administrador; també desaparició del llistat, inhabilitació de l’usuari i pèrdua de lectura després d’eliminar.
- No s’ha eliminat cap entrenador real durant la verificació.


### 2026-12-05 — Balanç simplificat
- Substituït el gràfic de tres grups Previsió/Meritació/Caixa per una comparació única Cobrat i despeses registrades, amb imports explícits. Retirat el gràfic d’evolució de cobraments nets.
- El gràfic per categoria només apareix si hi ha més d’una despesa real positiva i més d’una categoria amb import. Cap gràfic redundant quan només hi ha una despesa.
- Targetes de la mateixa mida, imports centrats als dos eixos i notes centrades a sota. Retirats «Previstes · reals» i la fórmula de sota el saldo de caixa. La targeta Despeses mostra ara l’import real registrat.
- «Punt d’equilibri» passa a «Inscripcions per cobrir les despeses registrades», amb singular/plural correcte i aclariment que depèn dels costos introduïts. El càlcul no s’ha alterat: ceil(despeses reals/preu mitjà de les inscripcions actives); 25 € de despeses poden quedar coberts amb una sola inscripció.
- TypeScript correcte. Verificació al navegador: imports centrats (desviació horitzontal 0 px, vertical 1 px), textos retirats absents i cap gràfic de categories en el cas d’una sola despesa.


### 2026-12-05 — Canvi inicial per propietari i repartiment real
- Migració `20261205195539_cash_change_contributors.sql` aplicada. Les aportacions de canvi s’identifiquen per propietari i import; els imports anteriors es preserven amb propietari pendent d’identificar. No s’ha inventat ni assignat cap propietari a diners reals.
- Desament atòmic, només administradors de la mateixa organització; valida noms, imports, duplicats i suma en cèntims. Revisió optimista i bloqueig de l’esdeveniment impedeixen sobreescriure canvis d’un altre dispositiu. S’auditen totals anteriors/nous sense incloure noms.
- El benefici actual passa a cobrat net menys despeses reals, tant a `balance()` com al resum SQL dels entrenadors i als balanços generals/exports que comparteixen aquest càlcul. El benefici previst es manté separat.
- Caixa mostra efectiu, canvi a retornar als propietaris, reserva per despeses encara no descomptades de l’efectiu i benefici disponible. No es compta el canvi com a ingrés ni es resten dues vegades les despeses pagades en efectiu. Si hi ha cobraments fora d’efectiu o falta canvi, s’avisa i no es promet un repartiment que no es pugui fer.
- El repartiment entre el nombre d’entrenadors configurat es fa en cèntims exactes; el residu d’un cèntim es reparteix de manera que la suma coincideixi amb el total. La pantalla és un càlcul de repartiment, no registra lliuraments ni transferències reals.
- Targetes de 174 px (abans 220), números amb la mateixa mida, panells sense estirament vertical. Retirats text explicatiu llarg i despesa pendent; recuperat Punt d’equilibri. Ingrés mitjà i cost mitjà indiquen explícitament per participant.
- 55 proves i TypeScript passen. Prova remota amb dades fictícies dins una transacció revertida: propietari, suma i rebuig de revisió obsoleta correctes. No s’han modificat ni abonat imports reals.
- Verificat al navegador real a estiu 2025: cobrat 2820 €, despeses 25 €, benefici 2795 €, canvi anterior 26 € pendent d’identificar, repartiment 931,67 + 931,67 + 931,66. Imports centrats i mida de font conservada; textos retirats absents.

### Simplificació i historial de l’equip — 5/12/2026
- Canvi aportat: anotació lliure de propietari i quantitat, desada en sortir del camp, amb control de concurrència. Conserva les aportacions anteriors; no modifica cap saldo ni calcula repartiments.
- Importació sense passos visuals, opcions blanques i títol «Selecciona l’origen de l’arxiu». Eliminat l’accés duplicat des d’Inscripcions.
- Despeses: botó «Desa» i taula amb més contrast. Balanç general: filtre anual dins la capçalera i barres agrupades.
- Historial només d’invitacions, assignacions, retirades, eliminació de comptes i visites dels entrenadors. Identitat i data capturades al servidor; una visita per obertura autenticada de la pàgina, sense duplicar reintents ni actualitzacions de dades. No reconstrueix visites anteriors.
- Verificació: 57 proves correctes, TypeScript correcte, revisió al navegador de configuració, importació i balanços; RPC d’anotacions provada a Supabase amb rollback, sense canviar les dades reals. Advisors sense nous avisos de seguretat.

### Entrada dels entrenadors sense contrasenya — 5/12/2026
- Invitació: només nom i cognoms, amb sessió de Supabase generada al servidor i sense enviar cap correu. El nom no permet recuperar cap altre compte; un identificador intern aleatori evita col·lisions.
- L’enllaç es vincula al primer compte i permet reentrar amb el mateix nom durant els 7 dies de vigència, sense tornar a concedir permisos. Es comproven caducitat, revocació, rol i assignacions actuals abans d’emetre la sessió. Les invitacions antigues acceptades amb contrasenya no es debiliten retroactivament.
- Verificació: 59 proves locals, TypeScript, Auth real sense contrasenya i prova HTTP completa amb organització/event ficticis sense inscripcions. Entrada i cookies correctes, reutilització, rebuig de nom/token incorrectes, bloqueig d’administració i bloqueig després de retirar assignacions. Compte i dades ficticis eliminats en acabar.

### Versió mòbil — 5/12/2026
- Navegació pròpia amb menú lateral tancable i selector d’apartat; no hi ha una tira de pestanyes amb desplaçament lateral.
- Inscripcions en targetes desplegables, vuit per pàgina, amb totes les dades originals i títols llargs consultables. Pagaments en targetes amb imports etiquetats i accions tàctils. La vista d’ordinador conserva la taula completa.
- Indicadors en dues columnes; despeses i balanços en targetes; formularis i finestres ajustats al mòbil. El gràfic general ample se substitueix pels resums per tecnificació a la pantalla petita.
- Navegació entre pàgines del llistat torna al seu inici; canvi d’apartat torna al capdamunt. Menús i finestres bloquegen el desplaçament de la pantalla del darrere.
- Revisió amb navegador a amplades efectives de 320 i 433 px: inscripcions, desplegament de totes les dades, paginació, pagaments, despeses, balanç de tecnificació, balanç general, importació i configuració sense desbordament horitzontal. Finestra d’edició i de cobrament comprovades a 320 px sense desar dades reals. Retorn a ordinador: 41 files de pagaments i paginació mòbil oculta.
- TypeScript correcte, 59 proves correctes i diff sense errors d’espais.

### Inscripcions mòbils sense paginació — 5/12/2026
- Les targetes d’inscripcions ara mostren el llistat complet amb desplaçament vertical lliure, tant per a administració com per als tècnics amb accés de només lectura; tots dos utilitzen el mateix component.
- Es mantenen la cerca, l’ordenació i les fitxes desplegables. Els permisos dels tècnics continuen limitats a les tecnificacions assignades.
- Comprovació al navegador a 354 px: 27 targetes de 27 inscripcions, cap paginador i amplada del document igual a la pantalla. Cerca verificada (una coincidència) i restauració del llistat. TypeScript correcte.

### Horaris i Info per tecnificació — 5/12/2026
- Noves pestanyes entre Despeses i Balanç econòmic: Horaris (imatge JPG/PNG/WebP) i Info (enllaç HTTPS de Linktree i PDF a sota). Inicialment sense contingut.
- Només l’administrador pot desar l’enllaç o pujar/substituir fitxers. Entrenadors assignats: consulta dels materials de les seves tecnificacions, també des del selector mòbil. Actualització de materials via Realtime.
- Emmagatzematge privat, validació del contingut real dels fitxers i màxim 10 MB. La lectura del fitxer passa per una ruta autenticada que comprova els permisos actuals; no utilitza URL públiques.
- Verificació: 62 proves locals i TypeScript correctes; prova HTTP amb PNG i PDF reals en una organització fictícia, lectura del tècnic, denegació d’edició i denegació després de retirar assignacions. Fitxers, comptes i dades de prova eliminats. Revisió d’Info i Horaris a 320 px sense desplaçament lateral; cap fitxer de prova pujat a tecnificacions reals. Advisors sense nous avisos.

### GitHub Pages i servidor Supabase — 7/12/2026
- Interfície exportada estàticament al subdirectori `/tecnicat/`; rutes privades traslladades a una funció Edge amb autenticació de sessió i comprovació dels permisos vigents. La versió local conserva el seu servidor i la seva comprovació de sessió.
- Secrets de Google i xifratge a Vault, només consultables pel servidor. Estat OAuth amb nonce d’un sol ús i caducitat, verificat amb el compte administrador. Cap clau privada detectada al codi ni als fitxers estàtics generats.
- Prova del servidor publicat amb comptes i tecnificació ficticis: inici de sessió d’administració, invitació amb el domini públic, entrada del tècnic sense contrasenya, pujada de PNG/PDF, consulta autoritzada i denegació d’edició i d’accés després de retirar l’assignació. Importació CSV i XLSX i exportació Excel correctes. Origen aliè rebutjat. Comptes, documents i registres ficticis retirats.
- Compilació estàtica correcta. GitHub Actions també ha superat les comprovacions, les 62 proves i la compilació Next original. Publicació de Pages activada després de la verificació d’identitat del titular.
- Els materials utilitzen enllaços signats de 120 segons generats després de comprovar els permisos, renovats mentre la pantalla està oberta. El bucket continua privat.
- Advisors: cap avís nou; les taules internes estan deliberadament tancades amb RLS sense polítiques de client. Continua l’avís preexistent de protecció de contrasenyes filtrades desactivada.
- Comprovació visual a la URL pública: entrada i sortida d’un administrador fictici, navegació al balanç i vista de 390 px amb amplada del document de 390 px. Compte i tecnificació de prova eliminats. Retorn de Google Drive publicat i desat a Google Cloud; entrada Google d’administració oculta perquè el proveïdor no està habilitat.

### Materials i resum econòmic — 7/12/2026
- Eliminada la restricció pròpia de 10 MB del servidor i del bucket privat `event-materials` (`file_size_limit=null`); continua aplicant-se el límit global del pla de Supabase (50 MB en Free). Es conserven la validació del tipus real i els permisos de lectura i escriptura.
- Pujada HTTP comprovada de PNG i PDF de més de 12 MB cadascun, lectura del tècnic i denegació d’edició i d’accés retirat. Fitxers ficticis eliminats.
- Resum econòmic amb cinc indicadors: ingressos previstos, ingressos reals, despeses, benefici i benefici per tècnic. El benefici continua calculant-se amb els cobraments nets menys les despeses; repartiment segons els entrenadors de la tecnificació.
- Camp de canvi sense text d’exemple. Cinc targetes en una fila a ordinador; al mòbil, dues columnes i el benefici per tècnic a tota l’amplada.
- TypeScript i les 12 proves de tipus de materials i càlculs econòmics correctes.

### Llistats i balanç general mòbils — 7/12/2026
- Pagaments mostra totes les inscripcions filtrades amb desplaçament continu; eliminada la paginació mòbil. Excel, mode recepció i els comptadors de pendents i parcials s’oculten al mòbil i es mantenen a ordinador.
- Fletxa explícita als desplegables d’apartat i any. Filtre anual alineat amb el dashboard i targetes de tecnificació amb imports agrupats, benefici destacat i quota per tècnic a tota l’amplada.
- Anys calculats dinàmicament a partir de l’any explícit de l’edició en el nom, amb la data com a alternativa. Això conserva la data desada de l’edició 2025 i permet filtrar-la com a 2025; els nous anys apareixen sense configurar una llista fixa.
- Prova del filtre amb edicions 2024, 2025, 2026 i dades copiades; TypeScript correcte.

### Fitxes, PDF i invitacions — 7/12/2026
- Fitxa de participant sense resum de preus ni historial de moviments. Dades segons l’ordre de `source_columns`, etiquetes catalanes dels camps coneguts i alternativa ordenada per als registres antics; metadades internes excloses.
- Eliminats Excel i mode recepció de la barra de les inscripcions i pagaments en totes les amplades. Taula completa d’inscripcions sense alçada màxima ni desplaçament vertical interior.
- PDF privat amb previsualització integrada oberta a la primera pàgina, mantenint l’enllaç per obrir-lo i els permisos de consulta existents.
- Invitacions noves amb URL de l’arrel i token en el fragment; es conserven els 256 bits d’aleatorietat, hash al servidor, caducitat, assignacions i revocació. Es mantenen compatibles els enllaços anteriors. Textos d’ajuda retirats i confirmació «Enllaç creat.».
- Proves d’ordre, traducció, exclusió de metadades, token curt/antic i rebuig de tokens invàlids correctes. TypeScript i compilació Pages correctes.
- La comprovació real va detectar que el visor PDF natiu del navegador quedava en blanc. Substituït per un canvas de la primera pàgina amb PDF.js de Mozilla 6.5.438, carregat només quan s’obre Info. Worker, fonts i descodificadors servits des de la mateixa web, amb versió fixada al lockfile. No s’envien documents a cap visor extern. Compilació estàtica correcta.

### Català, castellà i nom de l’entrenador — 7/12/2026
- Selector Català/Castellano al menú lateral de tots els rols i a l’entrada normal i d’invitació. Català inicial, preferència desada per dispositiu i compartida entre pestanyes del mateix navegador.
- Localització de la presentació React (textos, etiquetes, accessibilitat, placeholders, estats i dates), sense modificar els valors de formulari, identificadors ni dades desades. Els noms i les respostes personals es conserven. Els desplegables mantenen els valors originals en canviar idioma.
- Perfil d’entrenador amb el nom i cognoms introduïts a la invitació. Noms existents recuperats dels perfils de l’equip; metadades de nom només per presentar el perfil, mai per decidir permisos.
- TypeScript, compilació estàtica i proves de traducció, canvi de tornada al català, dades personals, valors de formulari i handlers correctes.


## Editor de classes a Horaris
- Graella amb grups i franges editables, classes amb entrenador, espai, notes i colors. Classes comunes amb fusió horitzontal i vertical.
- Vista mòbil per grup, sense paginació ni desplaçament horitzontal; entrenadors assignats només consulten. Es manté la pujada d’imatges anterior.
- Desament explícit amb control de versió, consulta protegida per RLS, relectura i notificacions en temps real.
- 71 comprovacions locals correctes, inclosos conflictes de caselles, hores invàlides, revocació d’accés i intents d’escriptura d’entrenadors. TypeScript i exportació estàtica correctes.
- Comprovació remota en una tecnificació temporal: creació, classe comuna de quatre grups, classe de dues franges amb notes i espai, desament i recuperació, canvi d’hora a 08:45. Vista mòbil a 368 px sense desplaçament horitzontal i formulari complet dins la pantalla.
- SQL/RLS remot: entrenador assignat pot llegir; RPC i escriptura directa denegats; en retirar l’assignació deixa de poder llegir. Prova dins una transacció revertida.


## Franges proporcionals i accions directes
- Alçada segons minuts; control amb captura del punter, tacte i fletxes de teclat per ajustar durada en salts de 5 minuts. Les franges posteriors conserven durada i pauses.
- Reordenació amb posició, amunt i avall. Les classes segueixen les seves franges; les fusions que deixen de ser consecutives es divideixen sense perdre caselles.
- Activitat comuna per fila amb confirmació abans de substituir altres classes i conservació dels fragments de fora del rang.
- Aplicar/Cancel·lar al principi del formulari amb posició fixa durant l’scroll; capçalera simplificada.
- 74 proves correctes; TypeScript i compilació de GitHub Pages correctes.
- Verificació visual publicada: files de 15/30/60 minuts mesuren 30/60/120 píxels. Arrossegament de 30 píxels amplia 30→45 minuts i desplaça les franges següents; l’activitat de fila sencera crea colspan=3; la posició 11→1 recalcula les hores i mou la classe. Aplicar/Cancel·lar visibles amb més de 1500 píxels d’scroll. Les proves de navegador no es desen a l’horari de l’usuari.
