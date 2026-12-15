# Decisiones técnicas

Cada entrada dice qué se eligió, por qué, y qué se pierde. Están para poder
revertirlas con conocimiento de causa.

---

## 1. Driver de datos intercambiable en vez de Supabase directo

**Decisión.** Toda la persistencia pasa por `DataDriver`, con dos
implementaciones: JSON en disco (por defecto) y Supabase.

**Por qué.** El brief pide Supabase (§59) pero también que todo funcione desde
el primer minuto (§84, §109). Sin credenciales, un proyecto atado a Supabase es
una pantalla de error. Con el driver local, `npm run dev` da una aplicación
completa con datos reales.

**Qué se pierde.** Las agregaciones se hacen en memoria en lugar de en SQL. A
escala de club es irrelevante; a escala de federación habría que mover las
consultas pesadas a vistas SQL. El contrato del driver ya lo permite sin tocar
la UI.

**Alternativa descartada.** SQLite con `better-sqlite3`: mejor rendimiento, pero
compilación nativa y un tercer dialecto que mantener.

---

## 2. Autenticación propia en vez de Supabase Auth para email/contraseña

**Decisión.** LORDGYM gestiona sus sesiones (scrypt + cookie firmada). Supabase
Auth se usa sólo para Google.

**Por qué.** Si el login dependiera de Supabase, el modo local no tendría
autenticación y habría que simularla. Con sesiones propias, el mismo código
funciona con los dos drivers y el flujo demo es idéntico al real.

**Qué se pierde.** Verificación de email, recuperación de contraseña y MFA, que
Supabase Auth trae de serie. Están en la lista de pendientes de `SECURITY.md`.

---

## 3. Server Actions en vez de una API REST

**Decisión.** Mutaciones por Server Actions; `app/api/` sólo para lo que
necesita responder JSON a una petición del navegador.

**Por qué.** No hay clientes externos. Se ahorra la capa de fetch, los estados
de carga manuales y la duplicación de tipos.

**Qué se pierde.** Una API pública inmediata. Como la lógica vive en
`lib/services`, exponerla es envolverla, no reescribirla.

---

## 4. La plantilla se copia a la sesión al empezar

**Decisión.** `startSession` clona `workout_exercises` y `workout_sets` en
`session_exercises` y `session_sets`.

**Por qué.** Es lo que pide §105 y es lo correcto: si el entrenador cambia el
press banca de 4×6 a 5×5 el martes, la sesión del lunes debe seguir contando lo
que realmente se hizo.

**Qué se pierde.** Duplicación de filas. A cambio, el histórico es inmutable y
las gráficas no mienten nunca.

---

## 5. Récords calculados al cerrar la sesión, no al vuelo

**Decisión.** `finishSession` detecta los récords y los persiste en
`personal_records`, con una fila por (jugador, ejercicio, tipo).

**Por qué.** Consultar «¿cuál es tu mejor press banca?» debe ser una lectura,
no un recorrido de todo el histórico. Además permite fechar el récord.

**Qué se pierde.** Si se corrige una sesión antigua a mano, la tabla puede
quedar desfasada. Por eso existe `recomputeRecordsForAthlete()`, que la
reconstruye desde cero y se usa también al sembrar la demo.

**Detalle.** Durante el entrenamiento se muestra un aviso *optimista* de récord
comparando con la mejor marca previa; el récord real se confirma al cerrar. Se
avisa de récords de peso y repeticiones, no del 1RM estimado, porque es un
derivado y anunciarlo dos veces confunde.

---

## 6. Fórmula de Epley para el 1RM estimado

**Decisión.** `1RM = peso × (1 + reps / 30)`, como pide §29.

**Por qué.** Es la que especifica el brief, es la más extendida y con 1
repetición devuelve el propio peso.

**Qué se pierde.** Precisión con series largas: por encima de 10–12
repeticiones, Epley sobreestima. Brzycki o Lombardi corrigen ese tramo. Cambiarla
es tocar una función pura con tests.

---

## 7. Carga de entrenamiento por el método de Foster

**Decisión.** `carga = RPE de sesión × minutos`, en unidades arbitrarias (§26).
Se añade el ratio agudo:crónico (últimos 7 días ÷ media semanal de 28).

**Por qué.** Es el estándar de campo: una sola pregunta al deportista y una
métrica comparable entre sesiones de fuerza, velocidad y cardio.

**Qué se pierde.** No distingue tipo de esfuerzo. El ratio agudo:crónico es una
señal de seguimiento, no una predicción de lesión, y así se presenta.

---

## 8. Alertas automáticas explícitas, sin «recomendaciones» automáticas

**Decisión.** Se calculan alertas (RPE sostenido ≥ 8,5, 3 sesiones sin
completar, dolor ≥ 7/10, fatiga alta, pico de carga, caída de volumen) y se
muestran como señales con su motivo. La progresión automática (§69) existe como
función pura y se presenta siempre como sugerencia.

**Por qué.** §70 lo pide explícitamente: nada de convertir automatismos en
indicaciones médicas. El entrenador decide.

---

## 9. Sin drag & drop por librería

**Decisión.** Reordenar usa la API nativa de arrastre en escritorio y botones
de flecha en móvil. El calendario mueve sesiones con la misma técnica.

**Por qué.** `@dnd-kit` u otras librerías añaden peso y complejidad para una
interacción que el navegador ya resuelve. Y el arrastre nativo no funciona en
táctil, así que las flechas no son un parche: son la vía principal en móvil,
que es donde está el jugador.

**Qué se pierde.** Animaciones de reordenación más finas y arrastre táctil en
tablet. Si el entrenador acaba planificando desde iPad, ahí sí entraría
`@dnd-kit`.

---

## 10. Las series no se pintan como tabla en el modo entrenamiento

**Decisión.** Cada serie es una tarjeta de dos líneas (objetivo arriba, campos y
✓ abajo) en lugar de una fila de tabla con scroll horizontal.

**Por qué.** En un iPhone de 390 px, una tabla con serie, objetivo, kg, reps,
RPE y botón obliga a desplazarse en horizontal para llegar al ✓, que es la
acción más repetida de toda la aplicación (§66, §98). Se probó con navegador
real y no era usable.

**Qué se pierde.** La lectura en columnas que sí conserva el constructor del
entrenador, donde la pantalla es ancha y el uso es de escritorio.

---

## 11. Tipografía del sistema en vez de fuente web

**Decisión.** Pila `-apple-system, BlinkMacSystemFont, Segoe UI, Inter,
system-ui`.

**Por qué.** El brief pide que se vea especialmente bien en iPhone (§2): ahí la
pila del sistema es San Francisco, diseñada exactamente para eso. Además evita
descargar 100–200 kB de fuentes y elimina el parpadeo de carga (§95).

**Qué se pierde.** Identidad tipográfica idéntica en todas las plataformas. Se
compensa con el tratamiento del logotipo, el tracking negativo de los titulares
y las cifras tabulares en las métricas.

---

## 12. El seed vive en TypeScript, no en `seed.sql`

**Decisión.** La biblioteca de ejercicios, las pruebas y la demo están en
`src/lib/seed/` y se insertan por el mismo driver de datos.

**Por qué.** Un `seed.sql` paralelo se desincroniza con el modelo a la primera
migración. Así hay una sola fuente de verdad y funciona igual en local y en
Supabase.

**Qué se pierde.** No se puede sembrar desde `psql` sin arrancar la aplicación.

---

## 13. PostgreSQL directo como camino recomendado, con el esquema autoaplicado

**Decisión.** Añadir un tercer driver (`postgres-driver`) que habla SQL con `pg`
contra Neon, Vercel Postgres o un servidor propio, y elegirlo automáticamente
cuando el entorno trae una cadena de conexión. El esquema se aplica solo en el
primer arranque desde `db/postgres-schema.ts` (todo `IF NOT EXISTS`).

**Por qué.** Con Supabase quedaban tres pasos manuales antes de que la aplicación
funcionase: crear el proyecto, ejecutar `schema.sql` en el SQL Editor y copiar
cuatro variables. Conectando una base PostgreSQL desde el propio panel de Vercel,
la integración inyecta `DATABASE_URL` sola y no queda ningún SQL que ejecutar:
sólo hay que añadir `LORDGYM_SESSION_SECRET`. Menos pasos es menos sitios donde
un despliegue se queda a medias. Además se ahorra el salto por PostgREST, que
añadía una llamada HTTP a cada lectura.

**Seguridad.** El esquema de PostgreSQL directo no lleva RLS, a diferencia del de
Supabase. No es un descuido: RLS protege de clientes que hablan con la base con
la clave pública, y aquí el único cliente es este servidor. La autorización
sigue donde siempre, en `auth/guards.ts`, comprobada en cada lectura y cada
mutación. Los nombres de tabla y columna se validan contra el modelo y todos los
valores van parametrizados, así que la cláusula `Where` no puede inyectar SQL.

**Qué se pierde.** El panel de Supabase, su Storage y su Google Sign-In. Por eso
el driver de Supabase se mantiene entero y sigue siendo una opción soportada:
`LORDGYM_DB_DRIVER=supabase` la elige.


---

## 14. Ilustraciones propias en SVG, no fotos de terceros

**Decisión.** Dibujar cada ejercicio con un motor de posturas propio en SVG en
lugar de usar fotos o vídeos de bancos de imágenes o de otras webs de fitness.

**Por qué.** Las imágenes de un catálogo ajeno son de su autor: copiarlas expone
a quien publica la aplicación, no a quien las copió. Y aun con licencia, un
catálogo de fotos ajenas trae 48 estilos distintos, pesa megas, exige una CDN y
se rompe el día que el origen cambia de URL. Un sistema propio se ve coherente,
no pide una sola petición de red, funciona sin conexión y cubre también los
ejercicios que invente el entrenador.

**Qué se pierde.** El realismo de una foto o de un vídeo. Se compensa en parte
con el campo `video_url` de cada ejercicio, donde el entrenador puede enlazar su
propia demostración, y con `image_url` para una foto sobre la que tenga derechos.

---

## 15. Sin datos de demostración

**Decisión.** El sembrado inicial carga la biblioteca de ejercicios y de pruebas
—que es contenido del producto— y **dos cuentas reales vinculadas**: nada más.
Ni sesiones inventadas, ni histórico simulado, ni jugadores de relleno.

**Por qué.** Los datos falsos son estupendos para enseñar un producto y pésimos
para usarlo: el entrenador tiene que borrarlos uno a uno antes de empezar, y
mientras tanto las gráficas, los récords y las estadísticas mienten. Un club que
abre la aplicación quiere su plantilla, no la de un ejemplo.

**Qué se pierde.** La portada ya no se puede enseñar con las gráficas llenas.
A cambio, todo lo que aparece en pantalla ha ocurrido de verdad, que es la
primera regla del proyecto.


---

## 16. El PDF se genera en el servidor, no se imprime desde el navegador

**Decisión.** Componer el documento con `pdf-lib` y servirlo como descarga, en
lugar de una hoja de estilos de impresión y `window.print()`.

**Por qué.** En el iPhone, imprimir desde el navegador abre la hoja del sistema y
obliga a buscar «Guardar en Archivos»; y el resultado depende de los márgenes del
navegador. Un PDF servido se descarga de una vez, sale idéntico en cualquier
dispositivo y puede llevar las ilustraciones dibujadas como vectores, que era el
punto: la hoja que te llevas al gimnasio enseña lo mismo que la pantalla.

**Qué se pierde.** Una dependencia más y unos 100 kB en el servidor. A cambio no
hay que mantener un segundo juego de estilos sólo para el papel.


---

## 17. Las ilustraciones se animan con SMIL, y los isométricos no se mueven

**Decisión.** Cada postura puede declarar el otro extremo del recorrido (`end`)
y la figura lo recorre de ida y vuelta con `<animate>` dentro del propio SVG.
Los ejercicios isométricos —plancha, pino, front lever, L-sit…— se quedan
quietos a propósito.

**Por qué.** Un GIF de ejercicio pesa entre 200 kB y 2 MB, se pixela al ampliarlo
y hay que descargarlo. Aquí el movimiento son unos cientos de bytes de marcado
sobre un dibujo que ya estaba: se ve nítido a cualquier tamaño, funciona sin
conexión y el navegador lo interpola en el compositor sin coste de JavaScript.
Y como se interpola punto a punto, un ejercicio nuevo se anima escribiendo su
postura final, sin dibujar un solo fotograma más.

Lo de los isométricos no es pereza: una plancha **no se mueve**, y animarla
enseñaría mal el ejercicio. El movimiento tiene que ser verdad, igual que los
datos.

**Qué se pierde.** SMIL no se puede apagar desde CSS, así que la versión animada
es un componente de cliente para poder respetar `prefers-reduced-motion`. Las
listas siguen usando la versión estática, servida desde el servidor: 128
miniaturas moviéndose a la vez serían ruido, no información.

---

## 18. De wger se toma el catálogo, no los textos

**Decisión.** Usar el catálogo abierto de [wger](https://github.com/wger-project/wger)
—CC-BY-SA— para decidir **qué** ejercicios cubrir, y escribir en LORDGYM las
descripciones y la técnica.

**Por qué.** Dos razones, y las dos pesan. La legal: CC-BY-SA obliga a atribuir y
a mantener la misma licencia sobre el texto derivado; incrustar sus párrafos
enredaría la aplicación en una obligación que no hace falta asumir. Y la de
producto: su catálogo es multilingüe y desigual, con fichas traducidas a medias.
Una biblioteca donde las 128 fichas están escritas con la misma voz y el mismo
nivel de detalle vale más que uno con 872 de calidad variable.

**Qué se pierde.** Volumen. Se importaron 34 variantes bien escogidas en lugar de
los 872 registros: cada una con la ilustración del patrón que le corresponde, en
vez de cientos cayendo en un dibujo genérico. La atribución a wger está en el
README.

---

## 19. El vídeo del entrenador no se escribe en el catálogo

**Decisión.** Guardar el vídeo de técnica en una tabla propia, `exercise_media`,
con clave `(coach_id, exercise_id)`, en vez de rellenar `exercises.video_url`.

**Por qué.** La biblioteca global no es de nadie: son 932 filas con
`owner_coach_id = null` que ven todos los entrenadores. El vídeo en el que Josep
explica su press de banca es suyo y sólo suyo; escribirlo en la fila compartida
se lo enseñaría al club de al lado. Hay un segundo motivo, menos evidente pero
igual de real: `reconciliarBiblioteca()` reescribe las filas globales en cada
subida de versión del catálogo, así que un vídeo guardado ahí duraría hasta la
siguiente actualización.

Al mostrarlo manda el del entrenador; si no ha subido ninguno, se cae al enlace
que trajera el ejercicio. El jugador ve el de **su** entrenador, no el de otro.

**Qué se pierde.** Una consulta más por pantalla de ejercicios. Se resuelve con
`videoUrlsFor()`, que trae todos los vídeos de una lista en una sola llamada.

---

## 20. El descanso se cuenta contra el reloj, no restando segundos

**Decisión.** El temporizador guarda una hora de salida (`Date.now() + n`) y
calcula lo que queda en cada tick, en vez de restar uno cada segundo.

**Por qué.** Durante un descanso el móvil se guarda en el bolsillo, y ahí el
navegador frena o congela los temporizadores. Restando un segundo por tick, dos
minutos de descanso se convertían en cuatro y no había forma de darse cuenta de
por qué. Con una hora fija, el tiempo que pasa fuera cuenta igual y al sacar el
móvil el número ya es el correcto.

Va con dos cosas más que sólo tienen sentido juntas: el `AudioContext` se prepara
desde el gesto que marca la serie —en iOS nace suspendido y sólo arranca desde un
gesto, así que crearlo al terminar el descanso no sonaba nunca— y la pantalla se
mantiene encendida con `wakeLock` mientras se entrena.

**Qué se pierde.** Cuatro comprobaciones por segundo en lugar de una. Es
irrelevante al lado de que la cuenta sea verdad.

---

## 21. Se cachea una pantalla privada: el modo entrenamiento

**Decisión.** El service worker guarda la última versión de
`/player/workout/[id]`, en una caché aparte, y la borra al cerrar sesión.

**Por qué.** La regla del proyecto es no cachear nada personal. Aquí se rompe a
propósito: muchos gimnasios están en un sótano sin cobertura, y sin esto el
jugador que llega allí no puede ni abrir su rutina, por muy bien que la bandeja
de salida sepa guardar lo que apunte. Guardar esa pantalla es lo que convierte
«funciona sin conexión» en algo cierto.

Hay que pedirlo expresamente desde la propia pantalla (`postMessage`), porque a
ella casi nunca se llega con una navegación de verdad: se entra pulsando
«empezar» y Next resuelve eso con una petición de datos, no con una carga de
página, así que el service worker no llegaba a ver nunca la versión en HTML.

**Qué se pierde.** Queda una copia del entrenamiento en el disco del navegador
mientras haya sesión abierta. Va en su propia caché (`lordgym-private-*`), no se
mezcla con la estática, y se borra tanto al salir como al llegar a la pantalla de
acceso, para el caso de la sesión que caduca sola.

## 22. La valoración pendiente bloquea, no avisa

El manual de LORD GYM es explícito: con una valoración clínica pendiente «no
programar esfuerzos máximos, fuerza exigente, pliometría, tests ni ejercicios
que provoquen síntomas». Un aviso en pantalla no cumple eso, porque el
entrenador puede asignar igual.

Por eso la puerta vive en el servidor, en `assignWorkout`. Un entrenamiento que
contenga algo no autorizado no se asigna: la acción falla y dice qué ejercicio
queda fuera y por qué. La clasificación (`lib/domain/clinical.ts`) mira la
prescripción, no el nombre: una sentadilla sin carga ni RPE alto no es fuerza
exigente; la misma a 60 kg sí.

Tres reglas que no se negocian:

- **Sin fila registrada, todo bloqueado.** La ausencia de pauta no es una pauta
  permisiva. `permissionsOf(null)` devuelve los cuatro permisos en `false`.
- **La pauta la registra el entrenador, no el jugador.** El manual dice que «una
  casilla marcada por el usuario no sustituye la valoración». `saveGuidance`
  exige el vínculo activo entrenador↔jugador, y el estado `valorada` exige fecha
  de consulta y profesional: sin eso no es una pauta, es una casilla.
- **Marcar «valorada» no desbloquea nada por sí solo.** Cada una de las cuatro
  exigencias se abre por separado, y sólo con el estado en `valorada`.

Movilidad, prevención y rehabilitación nunca se bloquean: son justo lo que sí se
puede hacer mientras se espera la consulta.

Esto no es un diagnóstico ni una autorización para competir, y la aplicación lo
dice en pantalla cada vez.

## 23. Lo que no sabemos se dice, no se rellena con un cero

Tres sitios donde la aplicación mentía por omisión:

- **Carga semanal.** Sumaba `training_load_au ?? 0`, así que una semana sin
  sesiones registradas salía como «0 AU», igual que una semana de descarga real.
  Ahora es `null` y la tarjeta explica por qué: sin sesiones registradas, o
  cuántas de ellas traen minutos y RPE. Ausencia no es descanso.
- **Ratio agudo:crónico.** Se calculaba contando como 0 las sesiones sin RPE, y
  su aviso decía «referencia ≤ 1,3», que se lee como un umbral de seguridad. No
  lo hay. Ahora sólo entra la carga realmente registrada y el aviso dice lo que
  es: un cambio relativo respecto a las cuatro semanas anteriores.
- **Menú escolar.** Sólo existe del 15 al 21 de diciembre de 2026, que es lo que
  publicó el centro (S9). Fuera de esas fechas la pantalla dice que no hay menú.
  No se extrapola a enero ni se inventa un plato para que no quede un hueco. Lo
  que viene del comedor se distingue en pantalla de una propuesta de casa.

## 24. Las fuentes llevan su límite pegado

`lib/science/sources.ts` guarda las diez referencias del manual con el diseño
del estudio, la población y lo que **no** se puede concluir de cada una. S2, S3 y
S10 son hockey patines de élite adulta: orientan, no fijan la carga de un
juvenil. S4 revisa calambres asociados al ejercicio, no calambres en reposo.

Dos reglas: no se inventan citas, y Ramón Riverola queda como inspiración
metodológica general, nunca como autor ni avalista de un protocolo. Hay una
prueba que lo comprueba.

## 25. El mapa de síntomas va en su propia tabla

El manual (documento 06) pide registrar cada síntoma con zona exacta y lado,
tipo, intensidad 0–10, inicio y duración, qué ocurrió al parar, si lo acompañaba
hormigueo, debilidad o hinchazón, y el calzado o la superficie. Eso no cabe en
`pain_logs`, que guarda una zona, un lado y una intensidad 1–10.

Se añade `symptom_events` en vez de reescribir `pain_logs` porque cambiar la
escala de una tabla con datos ya guardados exige una migración reversible y una
copia de seguridad, y no se hace de paso. `pain_logs` sigue funcionando y la
pantalla de Salud enseña ambas cosas, separadas.

Todo campo que no se sepa se guarda como `null`. Un `0` en intensidad significa
«no dolía»; un hueco significa «no se valoró», y la pantalla escribe «sin
valorar» en vez de un número. Las casillas de hormigueo, debilidad e hinchazón
se envían sólo si se marcan: que nadie haya preguntado no es un «no».

Nada de esto se suma para producir una nota de aptitud. No hay semáforo.


## 26. El calendario entra como propuesta, nunca como un hecho

El documento 03 del manual dice que la consulta de solo lectura al calendario
del 1/12/2026 al 30/06/2027 devolvió **0 eventos** y que no hay partidos
confirmados. La pantalla parte de ahí: sin datos importados no se dibuja ningún
microciclo ni se sugiere un partido que nadie ha confirmado.

Lo que se importa entra como `propuesto`. Pasarlo a `confirmado` es un gesto
explícito del jugador, y en el caso de un partido se rechaza mientras la
valoración clínica siga pendiente: la aplicación no autoriza a competir.

El lector de `.ics` expande sólo lo que sabe expandir con certeza
(`FREQ=DAILY|WEEKLY|MONTHLY` con `INTERVAL`, `COUNT`, `UNTIL` y `BYDAY` sin
posición). `FREQ=YEARLY`, `BYSETPOS`, `BYMONTHDAY`, `BYYEARDAY`, `BYWEEKNO` y
`BYMONTH` se rechazan diciendo por qué, en lugar de aproximar las fechas. Una
fecha aproximada en un calendario de partidos es peor que no tenerla.

Reimportar es idempotente sobre `(athlete_id, source, external_id)`. Las
sesiones ya marcadas como `completado` no se tocan nunca: lo que ya ocurrió no
lo reescribe un fichero. Una cancelación marca el evento, no lo borra.

## 27. Un módulo `'use server'` sólo exporta funciones async

Exportar una constante desde un fichero con `'use server'` compila, pasa los
tests y luego revienta la página en ejecución con «A "use server" file can only
export async functions, found object». Ni `npm run build` ni la suite lo
detectaron: apareció en el navegador.

Las constantes de estado inicial viven ahora en `lib/actions/import-state.ts`,
sin `'use server'`, y `tests/use-server.test.ts` recorre `src/` y falla si
vuelve a colarse un export que no sea una función async, un tipo o un
reexport.

La lección general: una pantalla no está hecha hasta que se ha abierto en un
navegador de verdad.

## 28. El check-in pasa a 0–10 sin convertir lo ya guardado

El documento 05 pide sueño en horas reales más calidad 0–10, energía y fatiga
0–10, y dolor **por pie izquierdo, pie derecho y muslo derecho por separado**.
La tabla guardaba seis medidas de 1 a 5.

La migración es aditiva y reversible: no se borra ni se reescribe ninguna
columna. Se añaden las nuevas, las tres medidas que ya no se piden (estrés,
dolor muscular global y motivación) dejan de ser obligatorias y se quedan donde
están, y deshacerlo es un `drop column` de lo nuevo.

**No se convierte ningún valor.** Un 4 sobre 5 no es un 8 sobre 10, y
traducirlo sería inventar una precisión que nadie midió. Cada fila lleva su
`scale`, las filas anteriores se marcan como `1-5` y las medias, las alertas y
las gráficas sólo cuentan las de `0-10`. Mezclarlas daría un número con
pinta de media y sin significado.

Todas las medidas son opcionales y lo ausente se guarda como `null`. Un `0` de
dolor dice «hoy no me dolía», que es un dato; un hueco dice «no lo apunté», que
no lo es. La pantalla escribe «—» donde no hay dato en vez de un cero. Un
check-in entero en blanco se rechaza: una fila de nulos parecería un día
registrado.

El dolor de cada zona no se promedia en uno solo ni se suma: la asimetría entre
un pie y el otro es justo lo que una consulta mira.
