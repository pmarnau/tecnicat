# Cobertura de los 18 apartados

| Apartado             | Entregado                                                                                              | Límites                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| 1 Objetivo           | Flujos persistentes con PostgreSQL y APIs reales                                                       | Requiere configurar servicios                                                                                                   |
| 2 Diseño             | Nueve secciones, responsive y recepción                                                                | Componentes propios con Tailwind; no utiliza shadcn                                                                             |
| 3 Panel              | Filtros año/temporada/estado, resumen económico y comparación                                          | Google solo tiene fecha tras una sincronización real                                                                            |
| 4 Tecnificaciones    | Crear, editar, duplicar configuración, archivar, histórico, aforo y tarifas                            | Cartel como URL guardada; no editor de carteles                                                                                 |
| 5 Google/importación | OAuth PKCE, tokens cifrados, Drive paginado, Forms y Sheets, CSV/XLSX, cron                            | No hay pushes; Forms con adjuntos o cuadrículas complejas necesita ampliar mapeo; máximo 5000 filas/lote, 50 vinculaciones/cron |
| 6 Inscripciones      | Buscar, ordenar, filtrar pagos, ocultar club, ficha, exportar, ajustes                                 | La personalización de columnas es limitada; no constructor arbitrario de fichas                                                 |
| 7 Importes           | Fijo/sesión/día/modalidad, hermanos/club/especial, suplemento, ajuste/gratuidad con motivo             | No porcentajes; importaciones conservan precio inicial                                                                          |
| 8 Pagos              | Parciales, devoluciones admin, tres métodos, estado, actor, auditoría, idempotencia y eventos Realtime | No pasarela bancaria; concurrencia real y Realtime pendientes de credenciales                                                   |
| 9 Cambio             | Cálculo y botones de efectivo                                                                          | Validado visualmente con 35/50/15                                                                                               |
| 10 Asistencia        | Estados por sesión, contadores y cobro+llegada atómico                                                 | Sesiones mediante nombre, sin planificador de horarios                                                                          |
| 11 Gastos            | Categorías, previsto/real/pagado, proveedor/fecha/método, edición y adjunto privado                    | No conciliación bancaria ni captura OCR                                                                                         |
| 12 Balance           | Caja/devengo/previsión, margen, equilibrio aproximado, gráficos y comparación                          | Devengo basado en inscripción activa; sin contabilidad de doble partida                                                         |
| 13 Cierre            | Fondo inicial, esperado/contado/diferencia, bloqueo, PDF/XLSX                                          | Cierre único definitivo, sin reapertura                                                                                         |
| 14 Histórico         | Filtros, archivado, comparación económica, snapshots de precios                                        | Un evento en cada ficha; resumen agregado según filtros                                                                         |
| 15 Roles             | Admin, recepción y entrenador, asignación, revocación y auditoría                                      | Cuentas se crean en Supabase Auth; no pantalla de invitaciones ni MFA propia                                                    |
| 16 Seguridad         | RLS, minimización, bucket privado, tokens cifrados, anonimización y conservación configurable          | Backups, borrado completo, revisión legal y ejecución de conservación son operaciones administrativas                           |
| 17 Arquitectura      | Next/TS/Tailwind, Supabase/Auth/Realtime, Google, cola de cobros, Vercel                               | Sin PWA/service worker; cola local con Web Locks; se recomienda una pestaña por puesto                                          |
| 18 Entrega           | Fuente, lockfile, migraciones, demo/seed, pruebas, CI y documentación                                  | No se han usado credenciales reales ni se ha publicado                                                                          |

## Verificación realizada

- TypeScript y compilación de producción: consultar `VERIFICACION.md` para el resultado final.
- Pruebas unitarias y SQL/RLS sobre PGlite; el esquema simulado de Auth/Storage no acredita el funcionamiento del servicio Supabase.
- Navegador: navegación de cobros y cálculo 35 € / 50 € / 15 €. Revisión de diseño en escritorio y viewport de móvil; los fallos visuales observados se corrigieron.
- Dependencias de producción: auditoría del registro sin avisos tras retirar una dependencia no usada y actualizar uuid transitivo de ExcelJS.

## Pendiente antes de operación real

1. Configurar Supabase y ejecutar migraciones/advisors en ese proyecto, sin exponer esquema private.
2. Comprobar RLS y roles por API con usuarios reales, enlaces privados de Storage y revocación de accesos.
3. Completar ambos OAuth, consentimiento de Google y una importación manual y programada.
4. Ejecutar `pnpm test:db` y prueba de dos dispositivos; comprobar pérdida de respuesta, replay y Realtime.
5. Configurar backups, restauración, retención, soporte de incidencias y revisión de privacidad.

Estas limitaciones se declaran expresamente; no se presentan integraciones pendientes como verificadas.
