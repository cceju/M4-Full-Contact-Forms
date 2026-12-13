import { useQueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { chaos } from '../mocks/chaos'
import { db } from '../mocks/db'
import { fighterKeys } from '../queries/fighterKeys'

/**
 * Panel para la demo/corrección: fuerza desde la UI los estados que si no
 * serían difíciles de ver (carga lenta, error 500, datos corruptos).
 */
export function ChaosPanel() {
  const settings = useSyncExternalStore(chaos.subscribe, chaos.get)
  const queryClient = useQueryClient()
  const refreshLists = () => queryClient.invalidateQueries({ queryKey: fighterKeys.all })

  return (
    <details className="chaos">
      <summary>
        Laboratorio de caos <span className="muted">(servidor simulado con MSW)</span>
      </summary>
      <p className="muted">
        No hay backend real: las peticiones las responde un service worker. Desde aquí puedes
        provocar los casos difíciles para comprobar cómo responde la interfaz.
      </p>
      <div className="chaos__grid">
        <label className="check">
          <input
            type="checkbox"
            checked={settings.corruptRecord}
            onChange={(e) => {
              chaos.set({ corruptRecord: e.target.checked })
              void refreshLists()
            }}
          />
          <span>Incluir un registro corrupto en el listado (bonus Zod)</span>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={settings.brokenEnvelope}
            onChange={(e) => {
              chaos.set({ brokenEnvelope: e.target.checked })
              void refreshLists()
            }}
          />
          <span>Romper el formato de la respuesta del listado</span>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={settings.failNextCreate}
            onChange={(e) => chaos.set({ failNextCreate: e.target.checked })}
          />
          <span>La próxima inscripción falla con un 500</span>
        </label>
        <label className="field field--inline">
          <span className="field__label">Latencia</span>
          <select
            value={settings.latencyMs}
            onChange={(e) => chaos.set({ latencyMs: Number(e.target.value) })}
          >
            <option value={0}>Sin espera</option>
            <option value={700}>Normal (0,7 s)</option>
            <option value={2500}>Lenta (2,5 s)</option>
          </select>
        </label>
      </div>
      <div className="form__actions">
        <button type="button" className="button button--small" onClick={() => void refreshLists()}>
          Refrescar datos
        </button>
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => {
            db.reset()
            void refreshLists()
          }}
        >
          Restaurar datos de ejemplo
        </button>
      </div>
    </details>
  )
}
