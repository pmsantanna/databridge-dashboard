import { useEffect, useState } from 'react'

export default function useFetch(url, deps = []) {
  const [data,    setData]    = useState(null)
  const [loading, setLoading] = useState(!!url)
  const [error,   setError]   = useState(null)

  useEffect(() => {
    if (!url) { setLoading(false); return }   // modo demo: nada a buscar
    setLoading(true)
    setError(null)
    fetch(url)
      .then(r => { if (!r.ok) throw new Error(r.statusText); return r.json() })
      .then(setData)
      .catch(setError)
      .finally(() => setLoading(false))
  }, deps)

  return { data, loading, error }
}
