# Declaración de uso de inteligencia artificial

## Herramienta utilizada

- **Claude (modelo Claude Opus 5.5, de Anthropic)**, a través de Claude Code.
- Fecha: diciembre de 2026.

## Qué ha hecho la IA

A partir del enunciado y la rúbrica de la práctica M4, la IA:

- propuso el dominio (inscripción de púgiles para una velada amateur de full contact) y sus reglas de negocio;
- generó el código de la aplicación (esquemas Zod, formulario, hooks de TanStack Query, servidor simulado con MSW, estilos);
- escribió los tests con Vitest y Testing Library;
- redactó este README y organizó el historial de commits.

Los commits generados con IA llevan el trailer `Co-Authored-By: Claude`, de modo que el historial muestra qué partes se hicieron con ayuda de la IA.

## Qué se ha verificado

- `npm run lint`, `npm run typecheck`, `npm test` (28 tests) y `npm run build` pasan sin errores.
- La app se ha probado en un navegador (Chrome headless) recorriendo los flujos de error, envío, éxito y registro corrupto. Las capturas de `docs/capturas` salen de esa prueba.

## Revisión del alumno

<!-- Completa esta sección con tus palabras antes de entregar: qué has revisado, qué
has entendido o cambiado y qué partes podrías explicar en una defensa oral. -->

## Por qué se declara

La rúbrica pide una declaración explícita del uso de IA. Se declara también para dejar claro qué parte del trabajo es asistida y cuál es revisión y comprensión propia.
