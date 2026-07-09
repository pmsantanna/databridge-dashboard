import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

/* ══════════════════════════════════════════════════════════════════
   SEQUÊNCIA — a hélice não é decoração: é o histórico.
   Cada degrau da dupla-hélice é uma travessia real, as recentes no
   topo. Verde concluiu, âmbar corre, vermelho falhou. Passe o mouse
   para ler o degrau; clique para localizá-lo no diário.
   Wireframe em tudo — a molécula é feita de arame, como no pôster.
   ══════════════════════════════════════════════════════════════════ */

const STATUS_HEX = { DONE: 0x28c840, FAILED: 0xff5f57, RUNNING: 0xffbd2e }
const C = { dim: '#555', muted: '#83817b', ink: '#e8e6e1', border: '#1c1c1b' }
const mono = { fontFamily: "'JetBrains Mono', monospace" }

const statusLabel = s => s === 'DONE' ? 'concluída' : s === 'FAILED' ? 'falhou' : s === 'RUNNING' ? 'em travessia' : (s ?? '—').toLowerCase()
const statusCss   = s => s === 'DONE' ? '#28c840' : s === 'FAILED' ? '#ff5f57' : '#ffbd2e'
const fmt = n => Number(n ?? 0).toLocaleString('pt-BR')

const HEIGHT = 12, TURNS = 2.4, RADIUS = 1.6

const pointAt = (t, phase) => new THREE.Vector3(
  Math.cos(t * TURNS * Math.PI * 2 + phase) * RADIUS,
  (0.5 - t) * HEIGHT,
  Math.sin(t * TURNS * Math.PI * 2 + phase) * RADIUS,
)

export default function Sequencia({ runs, onSelect }) {
  const mountRef = useRef(null)
  const apiRef   = useRef({})          // ponte imperativa para dentro da cena
  const [lido, setLido] = useState(null)

  /* ── cena: montada uma vez ── */
  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const scene = new THREE.Scene()
    scene.fog = new THREE.Fog(0x0a0a0a, 8, 16)

    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 40)
    camera.position.set(0, 0, 10.5)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    mount.appendChild(renderer.domElement)

    const group = new THREE.Group()
    group.rotation.z = 0.18
    scene.add(group)

    // fitas: tubos em wireframe, como o torus do portfólio
    const strandMat = new THREE.MeshBasicMaterial({ color: 0x3a3a38, wireframe: true, transparent: true, opacity: 0.5 })
    const strandGeos = [0, Math.PI].map(phase => {
      const pts = Array.from({ length: 130 }, (_, i) => pointAt(-0.04 + (i / 129) * 1.08, phase))
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 130, 0.055, 5, false)
      group.add(new THREE.Mesh(geo, strandMat))
      return geo
    })

    // degraus vivem num subgrupo, reconstruído quando as runs mudam
    const rungGroup = new THREE.Group()
    group.add(rungGroup)

    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    let hovered = null

    const setHover = mesh => {
      if (hovered === mesh) return
      if (hovered) hovered.material.opacity = 0.45
      hovered = mesh
      if (hovered) {
        hovered.material.opacity = 1
        setLido(hovered.userData.run)
      }
      mount.style.cursor = hovered ? 'pointer' : 'default'
    }

    const onMove = e => {
      const r = mount.getBoundingClientRect()
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1
      pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)
      const hit = raycaster.intersectObjects(rungGroup.children, true)[0]
      setHover(hit ? (hit.object.userData.run ? hit.object : hit.object.parent) : null)
    }
    const onClick = () => { if (hovered?.userData?.run) onSelect?.(hovered.userData.run) }
    mount.addEventListener('mousemove', onMove)
    mount.addEventListener('click', onClick)

    const resize = () => {
      const w = mount.clientWidth, h = mount.clientHeight
      renderer.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    resize()
    window.addEventListener('resize', resize)

    let raf
    const animate = () => {
      raf = requestAnimationFrame(animate)
      if (!reduceMotion && !hovered) group.rotation.y += 0.0022   // pausa para ler
      renderer.render(scene, camera)
    }
    animate()

    apiRef.current.rungGroup = rungGroup
    apiRef.current.disposed = false

    return () => {
      apiRef.current.disposed = true
      cancelAnimationFrame(raf)
      mount.removeEventListener('mousemove', onMove)
      mount.removeEventListener('click', onClick)
      window.removeEventListener('resize', resize)
      strandGeos.forEach(g => g.dispose())
      renderer.dispose()
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement)
    }
  }, [])

  /* ── degraus: um por travessia, recentes no topo ── */
  useEffect(() => {
    const rungGroup = apiRef.current.rungGroup
    if (!rungGroup || apiRef.current.disposed) return

    // limpa os anteriores
    while (rungGroup.children.length) {
      const child = rungGroup.children.pop()
      child.traverse?.(o => { o.geometry?.dispose(); o.material?.dispose() })
      rungGroup.remove(child)
    }

    const lista = (runs ?? []).slice(0, 24)
    const N = Math.max(lista.length, 2)
    const nodeGeo = new THREE.IcosahedronGeometry(0.14, 0)

    lista.forEach((run, i) => {
      const t = 0.06 + (i / (N - 1)) * 0.88
      const a = pointAt(t, 0), b = pointAt(t, Math.PI)
      const dir = new THREE.Vector3().subVectors(b, a)

      const mat = new THREE.MeshBasicMaterial({
        color: STATUS_HEX[run.status] ?? 0x55534e,
        wireframe: true, transparent: true, opacity: 0.45,
      })

      const degrau = new THREE.Group()
      degrau.userData.run = run

      const barra = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, dir.length(), 5, 1, true), mat)
      barra.position.copy(a.clone().add(b).multiplyScalar(0.5))
      barra.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
      barra.userData.run = run
      degrau.add(barra)

      ;[a, b].forEach(p => {
        const no = new THREE.Mesh(nodeGeo, mat)
        no.position.copy(p)
        no.userData.run = run
        degrau.add(no)
      })

      degrau.material = mat   // atalho usado pelo hover
      rungGroup.add(degrau)
    })
  }, [runs])

  return (
    <div>
      <div ref={mountRef} style={{ height: 'min(62vh, 560px)', position: 'relative' }} aria-label="Hélice: cada degrau é uma travessia recente" role="img" />

      {/* leitor */}
      <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: 14, minHeight: 74 }}>
        {lido ? (
          <div style={{ ...mono, fontSize: 11, lineHeight: 1.9 }}>
            <span style={{ color: C.dim }}>{String(lido.id).padStart(3, '0')}</span>
            <span style={{ color: C.ink }}> {lido.routine}</span>
            <span style={{ color: statusCss(lido.status) }}> · {statusLabel(lido.status)}</span>
            <br />
            <span style={{ color: C.muted }}>{fmt(lido.inserted)} inseridos · {fmt(lido.skipped)} ignorados</span>
            <span style={{ color: C.dim }}> — clique no degrau para abrir no diário</span>
          </div>
        ) : (
          <div style={{ ...mono, fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: C.dim, lineHeight: 1.9 }}>
            cada degrau é uma travessia<br />recentes no topo — passe o mouse para ler
          </div>
        )}
      </div>
    </div>
  )
}
