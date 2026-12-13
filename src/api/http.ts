import { z } from 'zod'

/** Error HTTP del servidor (4xx/5xx) o de red (status 0). */
export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: Record<string, string>

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

/**
 * La respuesta llegó con 2xx pero no cumple el contrato Zod.
 * Es un fallo del servidor, no del usuario: no se muestra como error de formulario.
 */
export class ContractError extends Error {
  readonly endpoint: string
  readonly issues: z.core.$ZodIssue[]

  constructor(endpoint: string, issues: z.core.$ZodIssue[]) {
    super(`La respuesta de ${endpoint} no cumple el contrato esperado`)
    this.name = 'ContractError'
    this.endpoint = endpoint
    this.issues = issues
  }
}

const errorBodySchema = z.object({
  message: z.string(),
  fieldErrors: z.record(z.string(), z.string()).optional(),
})

const API_BASE = import.meta.env.VITE_API_URL ?? '/api'

export function apiUrl(path: string): string {
  return new URL(`${API_BASE}${path}`, window.location.origin).toString()
}

/** fetch + gestión de errores. Devuelve `unknown`: quien llama DEBE validarlo. */
export async function request(path: string, init?: RequestInit): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(apiUrl(path), {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, 'No se pudo conectar con el servidor. Revisa tu conexión.')
  }

  if (response.status === 204) return undefined

  const body: unknown = await response.json().catch(() => undefined)

  if (!response.ok) {
    const parsed = errorBodySchema.safeParse(body)
    throw new ApiError(
      response.status,
      parsed.success ? parsed.data.message : `Error inesperado del servidor (${response.status})`,
      parsed.success ? parsed.data.fieldErrors : undefined,
    )
  }

  return body
}

/** Valida `data` con `schema` usando safeParse; lanza ContractError si no encaja. */
export function parseOrThrow<T extends z.ZodType>(
  schema: T,
  data: unknown,
  endpoint: string,
): z.output<T> {
  const result = schema.safeParse(data)
  if (!result.success) throw new ContractError(endpoint, result.error.issues)
  return result.data
}
