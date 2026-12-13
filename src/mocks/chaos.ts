/**
 * "Laboratorio de caos": ajustes del servidor simulado que se pueden cambiar
 * desde la propia app para provocar los estados de carga, error y datos corruptos.
 * Store mínimo compatible con useSyncExternalStore.
 */
export type ChaosSettings = {
  /** Mete un registro que no cumple el contrato en GET /fighters. */
  corruptRecord: boolean
  /** Rompe el sobre de GET /fighters ({ items } en vez de { data, total }). */
  brokenEnvelope: boolean
  /** La próxima inscripción responde 500. */
  failNextCreate: boolean
  /** Latencia artificial de cada respuesta. */
  latencyMs: number
}

const IS_TEST = import.meta.env.MODE === 'test'

export const defaultChaos: ChaosSettings = {
  corruptRecord: !IS_TEST,
  brokenEnvelope: false,
  failNextCreate: false,
  latencyMs: IS_TEST ? 0 : 700,
}

let settings: ChaosSettings = { ...defaultChaos }
const listeners = new Set<() => void>()

export const chaos = {
  get: (): ChaosSettings => settings,
  set(patch: Partial<ChaosSettings>) {
    settings = { ...settings, ...patch }
    listeners.forEach((l) => l())
  },
  reset() {
    chaos.set({ ...defaultChaos })
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}
