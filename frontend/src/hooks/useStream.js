import { useEffect, useState } from 'react'

/**
 * Conecta em /api/stream via SSE.
 * Retorna um contador `tick` que incrementa a cada evento "update".
 * Passe `tick` como dependência do useFetch para forçar o refetch.
 * `enabled = false` (modo demo) pula a conexão sem violar as regras de hooks.
 */
export default function useStream(enabled = true) {
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!enabled) return
    const es = new EventSource('/api/stream')

    es.addEventListener('update', () => {
      setTick(t => t + 1)
    })

    es.onerror = () => {
      // reconecta automaticamente — o browser faz isso nativamente com SSE
    }

    return () => es.close()
  }, [enabled])

  return tick
}
