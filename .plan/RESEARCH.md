# Kocteau | Plan de estabilización del catálogo público

18 de diciembre de 2026 · Decisión técnica y secuencia de entrega

**Primera decisión.** Sacar la exploración musical del renderizado inicial de canciones. De 182 solicitudes salientes a Deezer, 151 pidieron canciones populares de artistas o pistas de álbumes. Es la señal más fuerte para decidir dónde intervenir. Mantener Cloudflare, Supabase Free, interfaz, autenticación, Markdown y rutas canónicas. Posponer servicios nuevos y bloqueos generales.

## Punto de partida para la siguiente sesión

Leer [CURRENT.md](../CURRENT.md) y revisar [#261](https://github.com/francozeta/kocteau/issues/261) y [#228](https://github.com/francozeta/kocteau/issues/228) antes de abrir trabajo paralelo. Las etapas 0 a 4 están propuestas. La [PR #325](https://github.com/francozeta/kocteau/pull/325) ya forma parte de la base medida.

Empezar por `/tracks/[slug]` y `getTrackRecommendations`. Comparar una visita sin desplazamiento, otra que alcance sugerencias y otra con proveedor indisponible. Separar invitado y sesión, caché fría y caliente. Reutilizar medidas existentes. Si falta correlación, añadir solo contadores agregados en preview para distinguir llamadas lógicas, aciertos y solicitudes reales. No deducir consumo por ruta de totales de zona.

Entregar una tabla antes/después, enlace a la PR y decisión de continuar o revertir en CURRENT.md. Mantener migraciones, WAF, DNS y cambios de ranking fuera de esa primera entrega.

## Evidencia de producción

Cloudflare Workers recibió el despliegue ba90846, versión 0043ace4, al 100 % a las 07:33 de Lima. Incluye la [PR #325](https://github.com/francozeta/kocteau/pull/325). Comparación del mismo día con diez minutos de separación para excluir la transición.

| Indicador | 04:30–07:30 | 07:40–10:40 |
|---|---:|---:|
| Entradas estimadas a kocteau.com | 759 | 1.226 |
| Invocaciones del Worker | 187 | 225 |
| Subsolicitudes por invocación | 1,50 | 1,68 |
| Solicitudes a api.deezer.com desde Workers | 125 | 182 |
| CPU p95 | 354 ms | 330 ms |
| Tiempo total del Worker p95 | 3,32 s | 3,55 s |
| Errores de ejecución | 0 | 0 |
| Entradas a /tracks/ | 11 | 22 |

Fuente reproducible en Cloudflare GraphQL. Usar workersInvocationsAdaptive para el script kocteau y httpRequestsAdaptiveGroups por host, distinguiendo eyeball de edgeWorkerFetch. El volumen y la composición cambiaron. El tiempo del Worker incluye esperas y no equivale a la carga percibida. No se puede atribuir la variación a la PR ni restar percentiles para estimar tiempo de red.

## Tres hipótesis y sus decisiones

### 1. La visita a una ficha dispara trabajo de descubrimiento

**Mecanismo confirmado. Atribución exacta pendiente.** En la segunda ventana hubo 101 solicitudes a /artist/*/top, 50 a /album/*/tracks, 11 a relacionados y 8 a álbumes de artistas. La [ficha](https://github.com/francozeta/kocteau/blob/ba9084601b8a351e13cfc463d12f96af0d55cc97/apps/web/app/%28main%29/tracks/%5Bslug%5D/page.tsx#L125-L132) arranca recomendaciones durante el renderizado. El [generador](https://github.com/francozeta/kocteau/blob/ba9084601b8a351e13cfc463d12f96af0d55cc97/apps/web/lib/deezer-candidate-source.ts#L71-L132) expande artistas relacionados y hasta cinco álbumes. La reutilización por petición elimina repeticiones idénticas, pero cada artista distinto sigue generando trabajo.

**Diseño.** Entregar contenido editorial, enlaces internos y sugerencias locales disponibles. Reutilizar una selección pública vigente por entidad y versión del algoritmo. Al acercarse la sección a pantalla, pedir únicamente lo faltante. Reutilizar el artista confirmado y consultar un solo grupo inicialmente. Reservar rarezas adicionales para interacción explícita. Compartir operaciones idénticas en curso con plazo y concurrencia acotados. Si falla el proveedor, mantener el contenido local y permitir reintentar.

**Bots.** De las 22 entradas a fichas, Cloudflare clasificó seis como SEO y tres como rastreadores de búsqueda. Las otras trece quedan sin clasificar. Servir el mismo contenido editorial a todos. Mantener WAF y límites específicos de expansión, validar parámetros antes de consultar y publicar solo enlaces canónicos en el sitemap. Un índice parcial o vencido no autoriza un 404. Mantener el piloto Markdown aislado hasta resolver revocación y visibilidad.

### 2. Supabase repite lecturas e invalida datos ajenos al cambio

Estadísticas acumuladas de pg_stat_statements desde el 7 de noviembre. Son patrones individuales de distintas versiones y consumidores.

| Patrón | Ejecuciones | Tiempo SQL acumulado |
|---|---:|---:|
| Entidad por proveedor, tipo e ID | 10.247 | 25,2 s |
| Reseñas con relaciones | 6.142 | 61,3 s |
| Pistas iniciales activas | 3.398 | 42,6 s |
| get_entity_review_summary | 1.711 | 67,9 s |

**Lectura única.** [La ficha](https://github.com/francozeta/kocteau/blob/ba9084601b8a351e13cfc463d12f96af0d55cc97/apps/web/lib/queries/entities.ts#L254-L314) recupera página y resumen por separado. Hay 18 reseñas, máximo dos por entidad, frente a doce por página. Compartir entre metadatos y HTML un lector público por ID. Si la primera página está completa, derivar cantidad y media con idéntica precisión, excluyendo notas nulas de la media. Mantener la RPC para páginas parciales y consultas exclusivas de resumen. Si la coordinación añade complejidad, evaluar una RPC que devuelva página y totales juntos bajo las mismas políticas de acceso. Nunca cargar todas las páginas para contar.

**Invalidación.** [Crear](https://github.com/francozeta/kocteau/blob/ba9084601b8a351e13cfc463d12f96af0d55cc97/apps/web/app/api/reviews/route.ts#L224-L249) y [editar o borrar](https://github.com/francozeta/kocteau/blob/ba9084601b8a351e13cfc463d12f96af0d55cc97/apps/web/app/api/reviews/%5BreviewId%5D/route.ts#L56-L78) repiten invalidaciones globales y específicas. Centralizar la política. Cambiar una reseña afecta ficha, autor, listas pertinentes y metadatos. Invalidar identidad del catálogo solo cuando cambie. Retirar etiquetas globales una vez cubiertos todos sus lectores. Al ocultar o borrar, impedir servir contenido obsoleto, incluido Markdown. Comprobar la ruta canónica plural antes de eliminar rutas antiguas de invalidación.

### 3. La identidad del proveedor atraviesa búsqueda y recomendaciones

[Search](https://github.com/francozeta/kocteau/blob/ba9084601b8a351e13cfc463d12f96af0d55cc97/apps/web/lib/search/catalog.ts#L269-L310) combina la RPC local y Deezer en paralelo. [Recomendaciones](https://github.com/francozeta/kocteau/blob/ba9084601b8a351e13cfc463d12f96af0d55cc97/apps/web/lib/queries/track-recommendations.ts#L419-L468) vuelve a resolver enlaces con filtros propios. El resolvedor heredado puede interpretar un error SQL como ausencia y activar Deezer. La incidencia por ruta sigue pendiente.

**Un contrato por dato.** La interfaz y los metadatos llaman al mismo lector de dominio. Solo ese lector decide caché, deduplicación y acceso al origen. Evitar un servicio universal que mezcle permisos, búsqueda y presentación.

| Responsable | Contrato y código que sustituye |
|---|---|
| Identidad | Resolver por lote claves únicas de proveedor, tipo e ID. Sustituir consultas dispersas. Distinguir encontrado, ausente, ambiguo y error. |
| Catálogo público | Reutilizar search_local_catalog y la normalización existente. Una consulta por término estabilizado. Expandir ante baja cobertura o intención amplia. |
| Proveedor | Adaptar búsqueda, detalles y recomendaciones. Un único presupuesto de reintentos en transporte. Evitar reintentos automáticos superpuestos de la [PR #326](https://github.com/francozeta/kocteau/pull/326). |
| Estado privado | Reutilizar get_viewer_review_collection_state por lote bajo la sesión. Aislar por cuenta y limpiar al salir. Nunca almacenar en caché pública. |

**Migración.** Supabase conserva entities.id y short_id. Crear entity_sources con referencia interna y unicidad por proveedor, tipo e ID externo. Copiar las 51 entidades vinculadas a Deezer y contrastar enlaces antes de cambiar lectores. Reutilizar catalog_source_observations como evidencia. Hay 22 identificadores de grabación MusicBrainz. Contrastar ISRC, artista, duración y edición. Separar casos ambiguos. Conservar solo datos permitidos y procedencia. Una caída externa puede afectar audio, portadas y novedades, sin romper reseñas ni URLs.

Evaluar un índice público de alias en Cloudflare únicamente si persisten lecturas repetidas. Derivarlo de Supabase y actualizarlo al cambiar el catálogo. Evitar escrituras por visita y un segundo catálogo editable.

## Orden de entrega

| Etapa | Cambio aislado | Condición para avanzar |
|---|---|---|
| 0 | Medir por plantilla de ruta, versión, sesión y caché. Registrar conteos agregados sin términos ni IDs personales. | Separar PostgREST, proveedor, CPU y tiempo hasta contenido visible. |
| 1 | Diferir expansión de recomendaciones. | Cero llamadas externas de recomendaciones antes del umbral. Mantener cobertura y tiempo hasta sugerencias. |
| 2 | Compartir página y resumen. Luego acotar invalidaciones en otra PR. | Dos lecturas frías pasan a una en páginas completas. Igualdad de puntuación, noindex, JSON-LD y revocación. |
| 3 | Unificar resolución y migrar alias. | 51 de 51 identidades conservadas, ninguna reseña huérfana y cero llamadas externas por error SQL. |
| 4 | Activar búsqueda local prioritaria y retirar ramas redundantes. | Comparar primer resultado seleccionable, calidad en búsquedas ambiguas y recuperación tras caída. |

Una preview por cambio. Comparar ventanas equivalentes por cada 100 visitas de la misma ruta, incluyendo p95, errores, caché y llamadas. Aplicar los [presupuestos provisionales](https://github.com/francozeta/kocteau/blob/ba9084601b8a351e13cfc463d12f96af0d55cc97/docs/maintainers/edge-security.md). Mantener aparte el experimento móvil [#324](https://github.com/francozeta/kocteau/pull/324). Si empeoran privacidad, SEO, precisión o latencia, revertir la etapa y conservar los datos originales. Eliminar lectores viejos, opciones temporales y consultas duplicadas tras verificar paridad. Registrar líneas netas y puntos de acceso retirados por PR.

Investigación de solo lectura. No se ejecutaron builds, pruebas ni cambios de producción. Las metas requieren validación.
