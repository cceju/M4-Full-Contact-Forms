# M4 · Full Contact Forms — *Full Contact Night*

> «Valida o muere.»

App en React para **inscribir púgiles en una velada amateur de full contact / kickboxing** y ver el cartel en tiempo real. Formulario serio con **React Hook Form + Zod**, datos remotos con **TanStack Query v5** y, como bonus, **validación de las respuestas del API con `safeParse`** que atrapa registros corruptos.

![Formulario con errores accesibles y resumen de errores](docs/capturas/errores-formulario.jpg)

## Por qué este dominio

Un registro genérico (nombre, email, contraseña) apenas tiene reglas interesantes. Una inscripción deportiva sí, y son reglas **entre campos** que obligan a usar bien Zod:

| Regla | Campos implicados |
| --- | --- |
| El peso tiene que entrar en la categoría elegida (Pluma = 54–60 kg…) | `weightKg` + `weightClass` |
| Debutante = 0 combates; Amateur ≥ 1; Semiprofesional ≥ 5 | `level` + `fightsCount` |
| Edad entre 16 y 45; si tienes 16–17, autorización del tutor obligatoria | `birthDate` + `guardianConsent` |
| Certificado médico emitido hace menos de 365 días y no en el futuro | `medicalCertDate` |
| El teléfono de emergencia no puede ser el tuyo (aunque lo escribas con `+34` o espacios) | `phone` + `emergencyContact.phone` |
| Hay que aceptar el reglamento | `acceptsRules` |

La tabla de categorías es **simplificada y propia de la práctica**, no la oficial de ninguna federación.

## Stack

- React 19 + Vite + TypeScript (modo estricto)
- React Hook Form 7 + `@hookform/resolvers` (`zodResolver`)
- Zod 4
- TanStack Query 5 (+ Devtools en desarrollo)
- MSW 3 como API simulada (navegador y tests)
- Vitest + Testing Library + jsdom
- Oxlint · GitHub Actions (lint, tipos, tests y build)

## Puesta en marcha

Requisitos: Node 20.19 o superior.

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Comprobación de tipos + build de producción |
| `npm run preview` | Sirve el build |
| `npm test` | Tests (una pasada) |
| `npm run test:watch` | Tests en modo watch |
| `npm run lint` | Oxlint |
| `npm run typecheck` | `tsc -b` |

No hace falta backend: **MSW** responde a `/api/*` desde un service worker, también en el build de producción. Las inscripciones se guardan en `localStorage`. Con «Restaurar datos de ejemplo», en el panel inferior, vuelves a la semilla.

## Estructura

```
src/
├── domain/        Categorías de peso, niveles y modalidades (datos del dominio)
├── schemas/       Esquemas Zod: única fuente de verdad de validación y tipos
├── api/           Cliente HTTP, errores tipados y endpoints que validan la respuesta
├── queries/       Query keys, queryOptions y hooks de TanStack Query
├── components/    Formulario, listado, estadísticas, panel de caos y piezas reutilizables
├── mocks/         Servidor simulado con MSW (handlers, "BD" y ajustes de caos)
├── lib/           Utilidades puras (fechas, ids de campos)
└── test/          Configuración de Vitest y servidor MSW para Node
```

## Decisiones técnicas

### React Hook Form

- Formulario **no controlado**: `register` + `handleSubmit`. Solo se observan con `useWatch` los 4 campos que alimentan la ayuda contextual.
- `mode: 'onTouched'`: no grita mientras escribes por primera vez. Valida al salir del campo y, después, en cada cambio.
- `deps` en los campos relacionados (por ejemplo, cambiar la categoría revalida el peso) para que los errores cruzados no se queden obsoletos.
- **Accesibilidad**: el componente `Field` conecta `label`/`htmlFor`, `aria-invalid`, `aria-required` y `aria-describedby` (ayuda + error). Los errores llevan icono y texto, no solo color. Al enviar aparece un **resumen de errores** con `role="alert"` y enlaces a cada campo, y el foco va al primer error **en orden visual**.
- Los errores de negocio del servidor (409 por email o teléfono duplicado, 422) se pintan en su campo con `setError`.
- El formulario se bloquea solo mientras viaja la petición, no durante la validación. Con `isSubmitting`, el campo con error estaría deshabilitado y no podría recibir el foco (lo detectó un test).

### Zod como única fuente de verdad

`src/schemas/fighter.ts` define:

- `fighterFieldsSchema`: forma y reglas de cada campo, con **mensajes propios en español**.
- `invariantRules`: reglas entre campos que **siempre** deben cumplirse.
- `registrationRules`: reglas que dependen de *hoy* (edad, caducidad del certificado).
- `fighterFormSchema = campos + acceptsRules + invariantRules + registrationRules`, que es lo que usa `zodResolver`.
- `fighterSchema = campos + id + createdAt + invariantRules`, el contrato de la respuesta del API.

Los tipos (`FighterFormValues`, `Fighter`, `NewFighter`) salen de `z.infer` y `z.input`; ninguno está escrito a mano. Las reglas que dependen de la fecha **no** se aplican a la respuesta: un púgil inscrito hace un año no es un «dato corrupto» porque su certificado haya caducado después.

### TanStack Query

```ts
fighterKeys.all            // ['fighters']
fighterKeys.lists()        // ['fighters', 'list']
fighterKeys.list(filters)  // ['fighters', 'list', { weightClass }]
fighterKeys.stats()        // ['fighters', 'stats']
```

- Claves **jerárquicas** en una fábrica: tras inscribir o retirar a alguien se invalida `fighterKeys.all`, y con eso se refrescan todos los listados filtrados **y** las estadísticas.
- `onSuccess` **devuelve** la promesa de `invalidateQueries`, así que la mutación sigue «pendiente» hasta que el listado está actualizado. El mensaje de éxito no llega antes que los datos.
- `queryOptions` reutilizables y `AbortSignal` propagado a `fetch`: si cambias de filtro rápido, se cancela la petición anterior.
- `placeholderData: keepPreviousData` al filtrar: la lista anterior se queda atenuada en vez de parpadear con un esqueleto.
- Reintentos con criterio: nunca se reintenta un 4xx ni un fallo de contrato, porque volver a pedir no lo arregla.

### Estados de la interfaz

| Situación | Qué ve el usuario |
| --- | --- |
| Carga inicial | Esqueleto animado (anunciado a lectores de pantalla) |
| Refresco en segundo plano | «Actualizando…» junto al título |
| Enviando | Botón con spinner «Inscribiendo…» y formulario bloqueado |
| Éxito | Aviso verde con el nombre y la categoría; formulario vaciado; listado ya actualizado |
| Error 500 / red | Aviso rojo; **no se pierde lo escrito** |
| Error 409 / 422 | Error en el campo concreto |
| Listado vacío | Mensaje distinto según haya filtro o no |
| Listado con error | Explicación + botón «Reintentar» |

## ★ Bonus: validación de la respuesta del API

![Registro corrupto descartado con el detalle de los errores de Zod](docs/capturas/registro-corrupto.jpg)

`src/api/fighters.ts` **nunca confía** en lo que devuelve el servidor (`request()` devuelve `unknown`):

1. El **sobre** de la respuesta (`{ data, total }`) se valida con `safeParse`. Si no encaja, se lanza `ContractError`, la query pasa a error y la interfaz explica que el servidor ha respondido en un formato que no entendemos, con los detalles técnicos plegados.
2. Cada púgil se valida **por separado** con `fighterSchema.safeParse`. Los que fallan **se descartan y se muestran aparte** con sus errores, y el resto del cartel se ve con normalidad. Un registro roto no debería tumbar una lista de 200.
3. `POST /fighters` también valida su respuesta 201.

**Cómo verlo**: el servidor simulado incluye por defecto un registro corrupto (`id: "fighter-42"`, peso `"72,5 kg"` como texto, categoría `superpesado`, email sin arroba, fecha `1998-02-30`, `emergencyContact: null`…). En el **Laboratorio de caos**, al pie de la página, puedes:

- quitar o poner ese registro corrupto,
- romper el formato de toda la respuesta del listado,
- hacer que la próxima inscripción falle con un 500,
- cambiar la latencia (0 s / 0,7 s / 2,5 s) para ver los estados de carga.

**Demostración automática** en `src/api/fighters.test.ts` y `src/App.test.tsx`:

- el registro corrupto se aparta y se reportan sus rutas de error (`id`, `createdAt`, `email`, `weightKg`, `weightClass`…);
- un sobre roto lanza `ContractError` y la interfaz ofrece reintentar;
- un registro con tipos correctos pero **incoherente** (95 kg en peso pluma) también se rechaza, gracias a `invariantRules`;
- una respuesta 201 sin el formato esperado lanza `ContractError`.

## Tests

```bash
npm test
```

28 tests en 3 ficheros:

- `schemas/fighter.test.ts`: cada refinamiento y sus mensajes.
- `api/fighters.test.ts`: contrato del API, el bonus y los errores 409.
- `App.test.tsx`: integración con MSW (carga, errores accesibles y foco, alta con invalidación, 409, 500, registro corrupto y reintento).

## Limitaciones conocidas

- No hay backend real; MSW lo simula también en producción. Para conectar uno, define `VITE_API_URL` y quita `enableMocking()` de `main.tsx`.
- La tabla de pesos y las reglas son una simplificación para la práctica.
- En la tarjeta del listado, la edad se calcula con la fecha actual del navegador.

## Declaración de uso de IA

Este proyecto se ha desarrollado **con ayuda de IA generativa**. Los detalles están en [DECLARACION_IA.md](DECLARACION_IA.md).
