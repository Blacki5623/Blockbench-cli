model('katana', { format: 'free', res: 4 })
mat('stahl', '#262a35', { noise: 0.05 })
mat('hamon', '#c9d2de', { noise: 0.05 })
mat('glut', '#ff2a3c', { noise: 0.08 })
mat('gold', '#d8a437', { noise: 0.08 })
mat('schwarz', '#17171d', { noise: 0.12 })
mat('lack', '#1b0d12', { noise: 0.1 })
mat('rot', '#a3121f', { style: 'cloth' })
// Griffwicklung: Rautenmuster
mat('wickel', '#17171d', {
  px: (x, y) =>
    (x + y) % 8 < 3 || (x - y + 800) % 8 < 3 ? ((x + y) % 2 ? '#17171d' : '#24242d') : '#b3202e',
})

const G = 8,
  P = [0, G + 5, 0],
  Y0 = G + 10.5,
  L = 30.5 // Griffboden, Drehpunkt (Hand), Klingenstart, Klingenlänge
const kurve = y => 3.2 * ((y - Y0) / L) ** 2 // Krümmung nach hinten (+z), Schneide zeigt nach vorne (-z)

// Verbindet Querschnitte [y,[[x,z],...]] zu einem Körper
function loft(name, pos, sec, m, skip = []) {
  const n = sec[0][1].length,
    V = [],
    F = []
  for (const [y, l] of sec) for (const [x, z] of l) V.push([x, y, z])
  for (let s = 0; s < sec.length - 1; s++)
    for (let j = 0; j < n; j++) {
      if (skip.includes(j)) continue
      const a = s * n + j,
        b = s * n + ((j + 1) % n)
      F.push([a, b, b + n, a + n])
    }
  const t = (sec.length - 1) * n
  for (let j = 1; j < n - 1; j++) F.push([0, j + 1, j], [t, t + j, t + j + 1])
  mesh(pos, V, F, m, { name })
}
// Klinge: Rücken | Hamon | glühende Schneide, Spitze läuft nach hinten zu
const ys = [0, 5, 10, 15, 20, 24, 27, 28.2, 29.2, 30, 30.5].map(y => y + Y0)
const quer = y => {
  const s = Math.max(0, (y - Y0 - 27) / 3.5) ** 1.7,
    d = 1 - 0.8 * s,
    c = kurve(y),
    k = (a, b) => c + a + (b - a) * s
  return {
    b: k(0.9, 0.9),
    r: k(0.1, 0.87),
    m: k(-0.6, 0.84),
    e: k(-1.1, 0.81),
    tb: 0.2 * d,
    tr: 0.32 * d,
    tm: 0.17 * d,
  }
}
const teil = f => ys.map(y => [y, f(quer(y))])
// Achteckiger Querschnitt für die Scheide
const acht = (y, a, b) => {
  const c = kurve(y) - 0.1,
    i = a * 0.5,
    k = b * 0.6
  return [
    y,
    [
      [-i, c + b],
      [i, c + b],
      [a, c + k],
      [a, c - k],
      [i, c - b],
      [-i, c - b],
      [-a, c - k],
      [-a, c + k],
    ],
  ]
}

bone('katana', P, () =>
  bone('swing', P, () => {
    loft(
      'klinge',
      [0, 0, 0],
      teil(q => [
        [-q.tb, q.b],
        [q.tb, q.b],
        [q.tr, q.r],
        [-q.tr, q.r],
      ]),
      'stahl',
      [2],
    )
    loft(
      'hamon',
      [0, 0, 0],
      teil(q => [
        [-q.tr, q.r],
        [q.tr, q.r],
        [q.tm, q.m],
        [-q.tm, q.m],
      ]),
      'hamon',
      [0, 2],
    )
    loft(
      'schneide',
      [0, 0, 0],
      teil(q => [
        [-q.tm, q.m],
        [q.tm, q.m],
        [0, q.e],
      ]),
      'glut',
      [0],
    )
    box([0, G + 10.3, -0.1], [0.9, 1.6, 2.4], 'gold', { c: 1, name: 'habaki' })
    cyl([0, G + 9.9, 0], 2.5, 0.4, 'schwarz', { sides: 16, name: 'tsuba' })
    torus([0, G + 10.1, 0], 2.5, 0.28, 'gold', { sides: 16, seg: 6, name: 'tsuba_rand' })
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) * Math.PI) / 2
      ball([1.75 * Math.cos(a), G + 10.1, 1.75 * Math.sin(a)], [0.38, 0.34, 0.38], 'glut', {
        sides: 6,
        rings: 4,
        name: 'juwel',
      })
    }
    box([0, G + 9.1, 0], [1.7, 0.8, 2.2], 'gold', { c: 1, name: 'fuchi' })
    box([0, G + 0.6, 0], [1.4, 8.5, 1.9], 'wickel', { c: 1, name: 'griff' })
    box([0, G - 0.1, 0], [1.6, 0.8, 2.1], 'gold', { c: 1, name: 'kashira' })
    mirror(() =>
      ball([0.72, G + 5.5, 0.1], [0.2, 0.9, 0.4], 'gold', { sides: 6, rings: 4, name: 'menuki_left' }),
    )
    bone('quaste', [0, G, 0], () => {
      cyl([0, G - 2.4, 0], 0.14, 2.4, 'rot', { sides: 5, name: 'schnur' })
      ball([0, G - 2.6, 0], 0.42, 'gold', { sides: 6, rings: 4, name: 'perle' })
      bone('quaste2', [0, G - 2.8, 0], () =>
        cyl([0, G - 6.4, 0], 0.75, 3.6, 'rot', { r2: 0.28, sides: 7, name: 'fransen' }),
      )
    })
    // Schweif: winzig (1:100) im Griff versteckt, Animation skaliert ihn auf 100
    bone('schweif', P, () => {
      const N = 15,
        A = 2.1,
        fade = ['#fff1ecf0', '#ff6a5fd0', '#ff2a3ca0', '#c8102e68', '#7a0a2030']
      const pt = i => {
        const t = i / N,
          a = t * A,
          o = 36 - 3 * t,
          n = 17 + (o - 17.5) * t ** 0.8
        return [
          [0.01 * n * Math.cos(a), 0.01 * n * Math.sin(a)],
          [0.01 * o * Math.cos(a), 0.01 * o * Math.sin(a)],
        ]
      }
      fade.forEach((c, b) => {
        const V = [],
          F = []
        for (let i = b * 3; i < b * 3 + 3; i++) {
          const [p, q] = pt(i),
            [r, s] = pt(i + 1),
            k = V.length
          for (const x of [0.002, -0.002]) for (const [y, z] of [p, q, s, r]) V.push([x, y, z])
          F.push([k, k + 1, k + 2, k + 3], [k + 7, k + 6, k + 5, k + 4])
        }
        mesh(P, V, F, c, { name: 'schweif' + b })
      })
    })
  }),
)

bone('saya', [9, P[1], 0], () => {
  const S = (n, a, b, x, z, m) =>
    loft(
      n,
      [9, 0, 0],
      Array.from({ length: Math.max(2, Math.ceil((b - a) / 4) + 1) }, (_, i) => {
        const k = Math.max(1, Math.ceil((b - a) / 4))
        return acht(Y0 + a + ((b - a) * i) / k, x, z)
      }),
      m,
    )
  S('koiguchi', 1.7, 2.7, 0.95, 1.75, 'gold')
  S('scheide', 2.7, 30.6, 0.8, 1.55, 'lack')
  S('band', 8, 8.8, 0.92, 1.68, 'gold')
  S('kordel', 9.2, 12.4, 0.95, 1.7, 'rot')
  S('band', 12.8, 13.6, 0.92, 1.68, 'gold')
  S('kojiri', 30.6, 32.2, 0.9, 1.65, 'gold')
})

// Einschlag: Splitterstern, ebenfalls winzig versteckt
bone('einschlag', P, () => {
  for (let i = 0; i < 10; i++) {
    const a = i * 36,
      r = i % 2 ? 0.16 : 0.1
    poly(
      P,
      [
        [-0.012, 0.02],
        [0.012, 0.02],
        [0, r],
      ],
      0.01,
      i % 2 ? '#ff2a3c' : '#ffd9a0',
      { rot: [(i % 3) * 14 - 14, 0, a], name: 'splitter' },
    )
  }
})

// Animationen
// Zeile: [Zeit, Schwung, Drehung y, Ebene z, [x,y,z], Schweif 0-1]. Schwung fällt = Schneide voran
const WEG = 0.001
function spiel(name, rows, extra = {}) {
  const T = {
    katana: { rot: {}, pos: {} },
    swing: { rot: {} },
    schweif: { scale: {} },
    quaste: { rot: {} },
    quaste2: { rot: {} },
    saya: { scale: { 0: WEG } },
    ...extra,
  }
  let vor = rows[0][1]
  for (const [t0, x, y, z, p, s = 0] of rows) {
    const t = +t0.toFixed(3),
      q = Math.max(-65, Math.min(65, (vor - x) * 0.5))
    vor = x
    T.katana.rot[t] = [0, y, z]
    T.katana.pos[t] = p
    T.swing.rot[t] = [x, 0, 0]
    T.schweif.scale[t] = s ? 100 * s : 1
    T.quaste.rot[t] = [q, 0, q * 0.2]
    T.quaste2.rot[t] = [q * 0.7, 0, 0]
  }
  anim(name, { len: rows.at(-1)[0] }, T)
}
const hoch = (h, rows) => rows.map(([t, x, y, z, p, s]) => [t, x, y, z, [p[0], p[1] + h, p[2]], s]) // Bahn anheben, damit die Spitze über dem Boden bleibt
const bereit = (t, d = 0) => [t, -20 + d, 0, 0, [0, 6, 0]]
const hieb = (t, d = 0) => [
  [t + 0.2, 75 + d, 0, -40, [5, 10, 5]],
  [t + 0.28, 86 + d, 0, -42, [5.5, 11, 6]],
  [t + 0.35, -40 + d, 0, -40, [0, 7, -6], 1],
  [t + 0.41, -122 + d, 0, -38, [-5, 2, -9], 1],
  [t + 0.5, -134 + d, 0, -38, [-5.5, 1.5, -9], 0.6],
  [t + 0.56, -136 + d, 0, -38, [-5.5, 1.5, -9]],
]
const auf = (t, d = 0) => [
  [t + 0.2, 30 + d, 0, 140, [-6, 3, 3]],
  [t + 0.27, 42 + d, 0, 142, [-6.5, 2, 4]],
  [t + 0.34, -70 + d, 0, 140, [0, 6, -7], 1],
  [t + 0.4, -152 + d, 0, 138, [5, 11, -5], 1],
  [t + 0.49, -166 + d, 0, 138, [5.5, 12, -4], 0.6],
  [t + 0.55, -168 + d, 0, 138, [5.5, 12, -4]],
]
const wirbel = (t, d = 0) => [
  [t + 0.2, 45 + d, 0, 84, [4, 6, 4]],
  [t + 0.28, 55 + d, 0, 86, [4, 6, 5]],
  [t + 0.35, -60 + d, 0, 90, [0, 7, -3], 1],
  [t + 0.42, -180 + d, 0, 92, [-2, 8, 0], 1],
  [t + 0.49, -300 + d, 0, 92, [0, 8, 2], 1],
  [t + 0.56, -405 + d, 0, 88, [0, 7, -3], 1],
  [t + 0.65, -440 + d, 0, 86, [0, 6, -4], 0.6],
  [t + 0.71, -444 + d, 0, 86, [0, 6, -4]],
]
const finale = (t, d = 0) => [
  [t + 0.25, 60 + d, 0, 0, [0, 18, 4]],
  [t + 0.42, 118 + d, 0, 0, [0, 26, 6]],
  [t + 0.5, 124 + d, 0, 0, [0, 27, 6]],
  [t + 0.57, 0 + d, 0, 0, [0, 14, -2], 1],
  [t + 0.63, -107 + d, 0, 0, [0, -4, -6], 1],
  [t + 0.72, -109 + d, 0, 0, [0, -4.5, -6], 0.7],
  [t + 0.8, -108 + d, 0, 0, [0, -4, -6]],
  [t + 1.15, -108 + d, 0, 0, [0, -4, -6]],
]
const knall = t => ({
  einschlag: {
    pos: { 0: [0, -11, -40] },
    scale: {
      0: 1,
      [(t + 0.6).toFixed(3)]: 1,
      [(t + 0.66).toFixed(3)]: 90,
      [(t + 0.76).toFixed(3)]: 130,
      [(t + 0.9).toFixed(3)]: 1,
    },
    rot: { 0: [0, 0, 0], [(t + 0.6).toFixed(3)]: [0, 0, 0], [(t + 0.9).toFixed(3)]: [0, 0, 50] },
  },
})

anim(
  'idle',
  { loop: true, len: 3 },
  {
    katana: {
      pos: { 0: [0, 1, 0], 1.5: [0, 2.5, 0], 3: [0, 1, 0] },
      rot: { 0: [0, -4, 0], 1.5: [0, 4, 0], 3: [0, -4, 0] },
    },
    saya: { pos: { 0: [0, 2.2, 0], 1.5: [0, 0.8, 0], 3: [0, 2.2, 0] } },
    quaste: { rot: { 0: [8, 0, 6], 1.5: [-8, 0, -6], 3: [8, 0, 6] } },
    quaste2: { rot: { 0: [-6, 0, 8], 1.5: [6, 0, -8], 3: [-6, 0, 8] } },
  },
)
// Iaido: Klinge steckt waagerecht in der Scheide, Zug nach vorne, direkt Schnitt, dann Wirbel in Bereitschaft
spiel(
  'ziehen',
  hoch(8, [
    [0, 90, 0, 0, [0, 6, 8]],
    [0.4, 90, 0, 0, [0, 6, 8]],
    [0.46, 90, 0, 0, [0, 6, 6]],
    [0.58, 90, 0, 0, [0, 6, -28]],
    [0.62, 88, 0, -20, [0, 7, -29]],
    [0.7, -30, 0, -60, [0, 8, -20], 1],
    [0.77, -118, 0, -62, [-4, 6, -14], 1],
    [0.87, -128, 0, -60, [-4, 6, -13], 0.6],
    [0.95, -132, 0, -55, [-4, 6, -12]],
    [1.3, -300, 0, -15, [0, 8, -3]],
    bereit(1.6, -360),
  ]),
  {
    saya: {
      rot: { 0: [90, 0, 0] },
      pos: { 0: [-9, 14, 8], 0.4: [-9, 14, 8], 0.46: [-9, 14, 9], 0.58: [-9, 14, 12], 0.8: [-9, 13, 14] },
      scale: { 0: 1, 0.8: 1, 1.05: WEG },
    },
  },
)
spiel('hieb', [bereit(0), ...hoch(7, hieb(0)), bereit(0.95)])
spiel('aufwaerts', [bereit(0), ...hoch(12, auf(0)), bereit(0.95)])
spiel('wirbel', [bereit(0), ...wirbel(0), bereit(1.15, -360)])
spiel('finale', [bereit(0), ...finale(0), bereit(1.6)], knall(0))
spiel(
  'combo',
  [
    bereit(0),
    ...hoch(7, hieb(0)),
    ...hoch(12, auf(0.5)),
    ...wirbel(1.02),
    ...finale(1.7, -360),
    bereit(3.35, -360),
  ],
  knall(1.7),
)
