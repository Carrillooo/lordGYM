# Estado del proyecto

Última actualización: la valoración pendiente bloquea de verdad, la carga deja de contar «no lo sabemos» como cero, y llegan Salud, Nutrición y Ciencia.

## Verificación

Todo lo que sigue está comprobado en esta misma entrega:

```
npm run lint       ✓ sin errores ni avisos
npm run typecheck  ✓ TypeScript estricto
npm test           ✓ 104 tests (incluye el ciclo completo, en local y en PostgreSQL)
npm run build      ✓ 44 rutas, sin avisos
```

Además se ha recorrido la aplicación con un navegador real (Chromium, iPhone 390
px y escritorio 1440 px), incluido el ciclo completo del brief §109:

1. El entrenador edita una serie en el constructor → **se autoguarda y persiste
   tras recargar**.
2. Asigna la sesión y el jugador la ve en su inicio.
3. El jugador entrena: 24 series registradas, descanso automático entre ellas y
   comentario para el entrenador.
4. Cierra con RPE y sensaciones → **pantalla de resumen** con tiempo, volumen,
   carga, récord conseguido y desglose por ejercicio.
5. El entrenador ve el resultado y el comentario en la ficha del jugador.

**Cero errores de consola y cero respuestas 5xx.**

Dos defectos se detectaron así y están corregidos, con test de regresión el
primero:

- La validación Zod rechazaba `null` en los campos de texto opcionales, de modo
  que el autoguardado del constructor fallaba en silencio.
- El resumen final se perdía porque, al revalidar la ruta, la sesión completada
  redirigía al inicio. Ahora una sesión cerrada **es** su pantalla de resumen y
  se puede volver a consultar desde el calendario.

---

## MVP del brief (§97)

| #   | Requisito                        | Estado |
| --- | -------------------------------- | ------ |
| 1   | Login / registro                 | ✅     |
| 2   | Entrenador / jugador             | ✅     |
| 3   | Vincular jugador con entrenador  | ✅ código + enlace `/join/CODE` |
| 4   | Crear ejercicios                 | ✅ biblioteca de 48 + propios |
| 5   | Crear entrenamiento              | ✅ constructor con autoguardado |
| 6   | Asignar entrenamiento            | ✅ uno, varios o todo el equipo |
| 7   | Jugador ve el entrenamiento      | ✅ inicio y página «Hoy» |
| 8   | Registrar series, reps y kg      | ✅ modo entrenamiento |
| 9   | Temporizador de descanso         | ✅ +30 s, saltar, vibración |
| 10  | Entrenamiento completado         | ✅ resumen con volumen, carga y PR |
| 11  | Historial                        | ✅ sesiones, series y última vez |
| 12  | Gráficas de progresión           | ✅ 5 métricas por ejercicio |
| 13  | RPE                              | ✅ por serie y de sesión |
| 14  | Calendario                       | ✅ entrenador (día/semana/mes) y jugador |
| 15  | Perfil del jugador               | ✅ ficha deportiva editable |

---

## Módulos avanzados

Implementados y en uso: programas (§30), plantillas (§31), duplicar sesión,
semana y programa (§33), superseries (§18), tipos de serie (§17), tests y
comparación (§39–§41), wellness y mapa de dolor (§24–§25), carga de
entrenamiento y ACWR (§26), récords y 1RM estimado (§28–§29), objetivos con
barra de progreso (§74), notas privadas (§42), mensajes con adjuntos (§43),
notificaciones en la aplicación (§44), alertas automáticas (§52), buscador
(§53), equipos (§54), filtros (§57), exportación CSV (§58), PWA (§64), modo
offline (§65), acciones rápidas (§67), autocompletar desde la última sesión
(§68), sugerencia de progresión (§69–§70), historial y comparación por
ejercicio (§71–§72), peso corporal (§73), comentarios y vídeo del jugador por
ejercicio (§75, §77), vídeo de técnica (§76), drag & drop (§80), autoguardado
(§81) y gamificación ligera (§50).

---

## Pendiente, y por qué

Nada de esto bloquea el uso del producto. Está ordenado por valor.

### 1. Subida de ficheros

Hoy las fotos de perfil, los vídeos de técnica y los vídeos del jugador se
añaden **por URL**. Falta subida real con almacenamiento (Supabase Storage),
validación de tipo y tamaño y URLs firmadas.

*Por qué no está:* requiere infraestructura de almacenamiento configurada; con
URL el flujo completo ya es funcional y verificable.

### 2. Exportación a PDF (§58)

El CSV funciona y se genera en el navegador. El PDF necesita una librería de
maquetación (o generación en servidor) y una plantilla de informe.

### 3. Notificaciones push (§44)

Las notificaciones existen dentro de la aplicación (campana, badges y bandeja).
Las push del sistema necesitan claves VAPID, permiso del usuario y un endpoint
de suscripción.

### 4. Frecuencia cardíaca y zonas de FC (§38)

Los ejercicios de cardio registran tiempo y distancia. Faltan pulsaciones y
zonas, que en la práctica quieren integrarse con pulsómetro (Garmin, Polar,
Apple Health) más que teclearse a mano.

### 5. Modo claro (§94)

El sistema visual está construido sobre variables CSS y `color-scheme`, así que
añadirlo es definir el segundo juego de tokens. No se ha hecho porque el brief
pide modo oscuro «principalmente» y ninguna pantalla está diseñada aún en claro.

### 6. Roles de staff adicionales (§55)

`coaches.staff_role` ya distingue entrenador principal, preparador físico y
fisioterapeuta, y el esquema lo soporta. Sólo se activa «entrenador principal»,
como pide el propio brief.

### 7. Endurecimiento para producción

Limitación de intentos de login, verificación de email, recuperación de
contraseña y cabeceras de seguridad. Detalle en [`SECURITY.md`](SECURITY.md).

---

## Ilustraciones y contenido inicial

Cada uno de los 48 ejercicios tiene **su propia ilustración** —figura humana en
la postura clave del movimiento, dibujada en SVG en línea— además de la
explicación de qué es y cómo se hace que ya traía. Se ven en la biblioteca del
entrenador, en el selector del constructor y, sobre todo, en el modo
entrenamiento, que es donde el jugador las necesita. Detalle del sistema en
[`ARCHITECTURE.md`](ARCHITECTURE.md) y el porqué en
[`DECISIONS.md`](DECISIONS.md) §14.

**Ya no hay datos de demostración** (§15). El primer arranque crea la biblioteca,
las pruebas físicas y dos cuentas vinculadas —Josep Sobervia como entrenador y
Adrián Carrillo como jugador—, y nada más. Ambas pueden cambiar su contraseña
desde la aplicación.

Verificado en navegador contra PostgreSQL, con la base recién creada: el
entrenador crea un entrenamiento, le añade un ejercicio desde el selector, se lo
asigna a Adrián; el jugador lo ve, entrena con la ilustración y la explicación
delante y registra las series. Cero errores de consola y cero respuestas 5xx.
El cambio de contraseña también: rechaza la actual incorrecta, y tras cambiarla
la antigua deja de servir y la nueva funciona.

---

## Biblioteca, PDF y móvil

La biblioteca pasa de 48 a **94 ejercicios**: calistenia (muscle-up, front lever,
planche, bandera, pino, L-sit, pistol…) y sala de máquinas (prensa, extensión y
curl femoral, contractora, cruce de poleas, predicador, press francés…). Todos
con su ilustración y su explicación, como los anteriores. Dos categorías nuevas,
Calistenia y Gimnasio, para filtrarlos.

**PDF imprimible** en tres sitios: la plantilla del entrenador, la rutina que el
jugador tiene asignada —antes de hacerla, con casillas en blanco para apuntar a
mano— y la sesión ya cerrada, con los resultados. Con las ilustraciones dibujadas
en vectorial.

**Repaso del móvil** medido en un iPhone de 390 px: ninguna pantalla desborda en
horizontal, no queda ninguna zona táctil por debajo de 44 px, los campos de kg,
reps y RPE miden 48 px y abren el teclado numérico, y el mapa de dolor tiene
ahora un desplegable alternativo, porque sus zonas no pueden ser todas grandes
sin destrozar el dibujo.

---

## Ilustraciones en movimiento

Cada postura puede declarar el otro extremo del recorrido y la figura lo hace de
ida y vuelta, animada dentro del propio SVG. **117 de los 128 ejercicios se
mueven**; los 11 restantes son isométricos —plancha, pino, front lever, L-sit,
bandera— y se quedan quietos a propósito, porque una plancha no se mueve.

No hay ningún GIF: el movimiento son unos cientos de bytes de marcado sobre un
dibujo que ya existía. Se ve nítido a cualquier tamaño, funciona sin conexión y
respeta «Reducir movimiento» del sistema. Las listas usan la versión estática:
128 miniaturas moviéndose a la vez serían ruido.

La biblioteca pasa de 94 a **128 ejercicios** con 34 variantes escogidas del
catálogo abierto de [wger](https://github.com/wger-project/wger) (CC-BY-SA):
press estrecho y declinado, aperturas, curl con barra y en polea, remo en T,
jalón estrecho, hiperextensiones, sentadilla hack y sumo, swing con kettlebell,
press Arnold… Los textos son propios; de wger se tomó qué cubrir, no su
contenido. El porqué está en [`DECISIONS.md`](DECISIONS.md) §17 y §18.

---

## Catálogo completo y bases ya sembradas

La biblioteca pasa de 128 a **932 ejercicios**: los 128 escritos a mano —con sus
pautas técnicas— más 804 importados del catálogo abierto de
[wger](https://github.com/wger-project/wger) (CC-BY-SA). Cada uno con la
ilustración de su patrón de movimiento; ninguno se queda con un dibujo genérico.

**wger no distribuye sus imágenes con el código**: sólo publica el catálogo. Las
fotos viven en su servidor. Por eso los 932 usan el sistema de figuras propio.

Y lo más importante para una instalación que ya esté en marcha: `app_state.seed`
guarda ahora una **versión**, y al arrancar con una distinta la base se pone al
día sola. Retira el equipo de demostración, limpia el historial inventado del
jugador, se asegura de que existe la cuenta del entrenador y actualiza la
biblioteca. Sin tocar datos de usuarios reales, cosa que hay un test que lo
comprueba. Detalle en [`ARCHITECTURE.md`](ARCHITECTURE.md).

---

## Requiere acción del usuario

Nada para probar la aplicación en local. Para producción:

1. **`LORDGYM_SESSION_SECRET`**: generar una cadena larga y aleatoria
   (`openssl rand -hex 32`). Sin ella el arranque falla a propósito.
2. **Cambiar la contraseña inicial** de las dos cuentas nada más entrar: la de
   por defecto (`lordgym2026`) está escrita en el repositorio. También se puede
   fijar otra en `LORDGYM_INITIAL_PASSWORD` antes del primer arranque.
3. **Base de datos** (obligatoria en Vercel, el disco no persiste): conectar un
   PostgreSQL — Neon o Vercel Postgres desde **Storage → Create Database** — y
   dejar que la integración inyecte `DATABASE_URL`. LORDGYM crea el esquema y
   siembra en el primer arranque, sin ejecutar ningún SQL a mano. La alternativa
   es Supabase (`supabase/schema.sql` + claves). Guía en
   [`DEPLOY.md`](DEPLOY.md); comprobación con `npm run check:db`.
4. **Google Sign-In** (opcional, requiere Supabase): activar el proveedor y añadir
   `https://<dominio>/auth/callback` a las *Redirect URLs*. Sin esto, el botón
   explica que falta configuración en lugar de fallar.

---

## Última entrega

Tres cosas que sólo se notan usando la app en un gimnasio de verdad.

**Vídeos.** Se acabó pegar enlaces. El entrenador sube su vídeo de técnica desde
el móvil a cualquier ejercicio —también a los 932 del catálogo, sin escribir en
la biblioteca compartida: va en `exercise_media`, por entrenador— y el jugador
graba su serie durante la sesión para que se la corrijan. Se reproducen dentro de
la app: salir a otra pestaña en mitad de una serie es perder el cronómetro y el
sitio. El almacén es intercambiable igual que el de datos (Vercel Blob, disco en
local, ninguno si no hay token) y con Blob el fichero va del navegador al almacén
sin tocar el servidor, porque una función de Vercel corta el cuerpo a 4,5 MB.

**Descanso.** El cronómetro restaba un segundo por tick, y el navegador congela
los temporizadores con la pantalla apagada: dos minutos de descanso se
convertían en cuatro. Ahora cuenta contra una hora de salida fija. El aviso
sonoro tampoco funcionaba en iPhone —y fallaba callando— porque el
`AudioContext` sólo arranca desde un gesto del usuario; se prepara con el dedo
que marca la serie. Y la pantalla ya no se apaga mientras se entrena.

**Sin cobertura.** Antes sólo se guardaban las series. Ahora también el
comentario y el cierre de la sesión, en una bandeja de salida que envía el cierre
el último (el servidor calcula el volumen con lo que tiene guardado). Terminar
sin red guarda el entreno en el móvil y lo dice tal cual, sin fingir que ha
llegado a ninguna parte. Y el service worker guarda la pantalla de entrenamiento
para poder abrirla en un sótano sin cobertura; es la única pantalla privada que
se cachea, va aparte y se borra al cerrar sesión.

Por el camino salió un fallo serio, y no en una revisión del código sino al
probar la app entera: la red de seguridad que repone las cuentas se había traído
consigo la limpieza del historial de demostración, y corría en **todos** los
arranques. En Vercel cada despliegue es un arranque, así que cada versión que se
subía dejaba al jugador sin sus sesiones, sus récords y sus asignaciones.
Corregido, con un test que arranca cuatro veces seguidas y comprueba que el
entrenamiento sigue ahí.

Comprobado en Chromium real (390 px): el vídeo del entrenador se ve en la sesión,
`/api/media` responde a `Range`, el descanso pasa de 01:30 a 00:30 al saltar el
reloj 60 s, el cierre sin red queda guardado y se envía solo al volver la
cobertura, y la pantalla de entrenamiento se recarga sin conexión y deja de
hacerlo tras cerrar sesión.

---

## Manual LORD GYM · lo entregado

El manual (V1.0, 15 dic 2026) pide convertir la plataforma en un centro de
rendimiento personal. Esto es lo que ya está dentro, por orden de entrega:

**Puerta clínica (documento 06).** Con la valoración pendiente, `assignWorkout`
no asigna entrenamientos que contengan esfuerzos máximos, fuerza con carga,
pliometría o tests. Sin pauta registrada no hay permiso. La pauta la registra el
entrenador con fecha y profesional, y cada exigencia se desbloquea por separado.
Movilidad, prevención y rehabilitación nunca se bloquean. Ver DECISIONS §22.

**Salud (`/player/salud`).** Mapa de síntomas con zona y lado, tipo, intensidad
0–10, duración, qué pasó al parar, hormigueo/debilidad/hinchazón y calzado. Lo
que no se sepa queda sin dato, no en cero. Además: qué preguntar en la consulta
y cuándo detenerse y llamar al 112. Ver DECISIONS §25.

**Carga sRPE (documento 05).** Minutos × RPE, en unidades arbitrarias. Una semana
sin sesiones registradas es `null`, no 0, y la tarjeta dice cuántas sesiones
traen RPE. El ratio agudo:crónico ya no se presenta como umbral de seguridad.
Ver DECISIONS §23.

**Nutrición (documento 04).** Menú del comedor del 15 al 21 de diciembre,
separando el centro de las propuestas de casa. Fuera de esas fechas, no hay
menú: no se extrapola.

**Ciencia (documento 07).** Las diez fuentes con población y límite. Sin citas
inventadas y sin atribuir protocolos a Riverola. Ver DECISIONS §24.

**Navegación.** La barra inferior pasa a cuatro destinos y un cajón «Más».

**Partidos (`/player/partidos`, documento 05).** Ficha con rival, categoría,
minutos, goles, tiros a portería e intentos, robos limpios y fallidos, faltas,
tarjetas, dolor antes/durante/después y RPE. Las tasas se calculan **sólo** si
se conoce el denominador; si no, la ficha dice «sin datos». Los totales van
separados por categoría a propósito: un cambio de categoría no es una caída de
rendimiento. Dentro, las cinco situaciones de vídeo del manual (1 contra 1,
amago del rival, presión con ayuda, robo fallido y una ofensiva).

**Calendario (`/player/calendario`, documento 03).** Importación de `.ics` y
CSV con vista previa antes de guardar, idempotente por
`(athlete_id, source, external_id)`, TZID y horario de verano correctos,
cancelaciones marcadas y solapes detectados. Lo que el lector no sabe expandir
con certeza se rechaza diciendo por qué. Todo entra como «propuesto»; confirmar
un partido con la valoración pendiente se rechaza. Ver DECISIONS §26.

**Menú escolar importable (documento 04).** Tabla `school_menus` con `source` y
`external_id`, importación CSV con vista previa y motivos de rechazo línea a
línea. Admite tanto una columna «comida» como comedores que publican primero,
segundo y postre por separado. Reimportar actualiza lo que cambió y deja el
resto igual.

**Check-in diario 0–10 (documento 05).** Horas reales de sueño más calidad,
energía y fatiga 0–10, dolor por pie izquierdo, pie derecho y muslo derecho por
separado, y si hubo calambre. Todo opcional: lo que no se midió se guarda como
`null` y la pantalla escribe «—», no un cero. La migración es aditiva y
reversible y **no convierte** los registros de 1–5: cada fila lleva su escala y
no se mezclan al promediar. Ver DECISIONS §28.

## Manual LORD GYM · lo que falta

Por orden de valor:

1. **Modo claro y `tokens.json`.** El manual lo pide explícitamente.
2. **Exportar y borrar datos** desde Ajustes, en CSV y JSON.
3. **Revisión de vídeo con el vídeo dentro.** Hoy las cinco situaciones se
   anotan a mano; falta poder adjuntar el clip y marcar el minuto.
4. **Aviso de solape** en el propio calendario cuando un partido importado cae
   encima de un entrenamiento: la detección ya existe, falta enseñarla.

## Lo que el manual nombra y no se ha recibido

No están en el repositorio y no se han inventado: `tokens.json`, `fuentes.json`,
`menu_15_21_dic.csv`, los SVG de `assets/` (sólo llegó una imagen de las once
tarjetas) y los documentos 01–07 como ficheros sueltos. El contenido se ha
tomado del manual en PDF, que sí llegó.

`perfil_privado.json` **no debe subirse** a ningún repositorio ni a un modelo
externo: contiene datos sensibles de un menor. Si hace falta, se importa en
local dentro de una sesión autenticada y con consentimiento.

## Próxima sesión

Por orden sugerido:

1. Notificaciones push y recordatorio de sesión: es lo que hace que la app se use
   tres meses y no tres semanas.
2. Recuperación de contraseña y límite de intentos en el acceso. Están señalados
   en [`SECURITY.md`](SECURITY.md) y hoy un olvido deja fuera sin vuelta atrás.
3. Informe PDF del jugador reutilizando lo que ya calcula `services/progress`.
4. Modo claro: segundo juego de tokens en `globals.css` y conmutador en ajustes.
5. Si el club crece: mover las agregaciones más pesadas
   (`getRoster`, `coachDashboardStats`) a vistas SQL detrás del mismo servicio.
