# Seguridad y operación

## Acceso efectivo

| Recurso                               | Administrador de la organización | Recepción asignada | Entrenador asignado                  | Otra organización / anónimo |
| ------------------------------------- | -------------------------------- | ------------------ | ------------------------------------ | --------------------------- |
| Eventos                               | Gestiona                         | Lee                | Lee                                  | No                          |
| Inscripciones con importes y origen   | Lee/ajusta por RPC               | Lee                | No                                   | No                          |
| Lista operativa mínima por RPC        | Lee                              | Lee                | Nombre, club, modalidad, cancelación | No                          |
| Contactos, nacimiento, autorizaciones | Lee                              | No                 | No                                   | No                          |
| Pagos                                 | Lee/cobra/devuelve               | Lee/cobra          | No                                   | No                          |
| Asistencia                            | Gestiona                         | Gestiona           | Gestiona                             | No                          |
| Gastos/justificantes/cierre           | Gestiona                         | No                 | No                                   | No                          |
| Auditoría/Google                      | Gestiona                         | No                 | No                                   | No                          |

RLS en todas las tablas públicas. El esquema privado no está expuesto al Data API; no lo añadas a los esquemas públicos en el panel. Las funciones privadas privilegiadas fijan search_path vacío y comprueban el usuario y el evento. Los wrappers de API usan SECURITY INVOKER. Las funciones de tokens y trabajo programado se conceden solo a service_role; las de permisos solo hacen consultas acotadas. No se usan claims de user_metadata para autorizar. Las funciones de trabajo programado actúan con la identidad del administrador conector, revalidan su rol y añaden una entrada de sincronización programada.

La auditoría guarda entidad, acción, actor, fecha y cambios de importes/cancelación; no conserva copias de nombres, contactos ni tokens. Los motivos de cobro/ajuste quedan asociados al movimiento o inscripción. Los justificantes se guardan en bucket no público, solo lectura de admin, con enlaces firmados de 60 segundos y descarga. Su acceso HTTP/Storage real está pendiente de validación con Supabase.

## Operación requerida antes de producción

- TLS en alojamiento y proveedor de base de datos, secretos en su gestor, sin claves secretas NEXT_PUBLIC.
- Sesiones cortas y revocación en Supabase Auth al dar de baja usuarios; las membresías y asignaciones se consultan en cada operación.
- La configuración local desactiva registro abierto; replica esta decisión en el panel de producción.
- Configurar recuperación de cuenta y correo transaccional de Auth con proveedor propio. La aplicación no duplica los correos de inscripción de Google Forms.
- Proteger dispositivos de recepción con bloqueo y cuentas individuales. La cola de intentos locales debe revisarse antes de borrar almacenamiento o retirar un equipo. No es un almacén cifrado independiente del navegador.
- Configurar alertas, limitación de peticiones del proveedor y cuotas de Google; no hay una capa propia de rate limiting distribuido.

## Conservación, anonimización y eliminación

Cada organización tiene retention_days configurable. Actualmente es una política guardada para revisión **manual**, no una eliminación programada. Revisa las fechas de tecnificaciones y anonimizalas desde Configuración cuando proceda.

La anonimización elimina la fila sensible, borra nombre/club/modalidad/nota y desvincula Google. Marca el evento como archivado y privacy_locked, impidiendo reimportación y reversión del bloqueo. Mantiene IDs internos y movimientos contables para auditoría. Los IDs de origen son hashes, que deben tratarse como seudónimos, no como una prueba de anonimato absoluto. Los motivos libres, justificantes y documentos de Google deben revisarse por separado: pueden contener información personal que esta operación no analiza. El responsable debe decidir su conservación y eliminación autorizada.

No hay un borrado en cascada de movimientos confirmados. La supresión total requiere un procedimiento administrativo que respete las obligaciones contables de la organización. No se incorporan plazos legales universales ni se declara cumplimiento automático con RGPD/LOPDGDD. Define finalidad, legitimación, información a familias, acceso, contratos con encargados, respuesta a derechos y evaluación de riesgos con el responsable de protección de datos.

## Copias y restauración

La aplicación **no activa un plan de backups del proveedor**. Configura backups y, si procede, PITR en Supabase; documenta el RPO/RTO y ensaya una restauración en otro proyecto. Exporta también los objetos privados de Storage: una copia SQL no contiene los binarios de justificantes. Guarda TOKEN_ENCRYPTION_KEY en un gestor de secretos recuperable; sin ella no se pueden descifrar tokens restaurados. No almacenes copias de producción en Git ni en el ZIP del proyecto.

Al restaurar, revisa membresías, revoca sesiones anteriores y tokens Google si el incidente afecta a credenciales, y ejecuta la batería de verificaciones en el entorno restaurado. La verificación de restauración no se ha ejecutado en esta entrega.
