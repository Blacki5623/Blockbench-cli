model('schwert', { format: 'free', res: 2 })
mat('stahl', '#b9c4d0', { style: 'metal' })
mat('gold', '#d9a62e', { style: 'metal' })
mat('leder', '#5a3420', { style: 'cloth' })

bone('schwert', [0, 6, 0], () => {
  poly(
    [0, 9, 0],
    [
      [-1.6, 0],
      [1.6, 0],
      [1.3, 24],
      [0, 29],
      [-1.3, 24],
    ],
    0.6,
    'stahl',
    { name: 'klinge' },
  )
  box([0, 9, 0], [0.7, 20, 0.9], '#7d8894', { c: 1, name: 'hohlkehle' })
  mirror(() =>
    poly(
      [0, 7, 0],
      [
        [0, 0],
        [5, 0.6],
        [6.5, 2.6],
        [4.5, 2.2],
        [0, 2],
      ],
      1.6,
      'gold',
      { name: 'parier_left' },
    ),
  )
  cyl([0, 1.5, 0], 0.8, 5.5, 'leder', { sides: 8, name: 'griff' })
  for (let y = 2; y < 7; y += 1.2) torus([0, y, 0], 0.8, 0.15, 'gold', { sides: 8, seg: 4, name: 'ring' })
  ball([0, 0.6, 0], 1.4, 'gold', { sides: 8, rings: 6, name: 'knauf' })
  ball([0, 8, -0.9], [0.9, 0.9, 0.5], '#c21f3a', { sides: 8, rings: 4, name: 'rubin' })
})
