model('roboter', { format: 'bedrock', res: 2 })
mat('blech', '#8fa3ad', { style: 'metal' })
mat('dunkel', '#3b444b', { style: 'metal' })
mat('rot', '#c8402f')
pal({ k: '#15191c', c: '#4ff0ff', r: '#ff5a3c', y: '#ffd23f' })

bone('body', [0, 12, 0], () => {
  box([0, 12, 0], [10, 11, 6], 'blech', {
    c: 1,
    paint: {
      north: [
        '..........',
        '.kkkkkkkk.',
        '.kryrcckk.',
        '.kkkkkkkk.',
        '..........',
        '..........',
        '...kkkk...',
        '...kkkk...',
        '..........',
        '..........',
        '..........',
      ],
    },
  })
  box([0, 11, 0], [8, 1, 5], 'dunkel', { c: 1 })
  box([0, 14, 4], [6, 7, 2], 'rot', { c: 1, name: 'rucksack' })
  bone('head', [0, 24, 0], () => {
    box([0, 23, 0], [4, 1, 4], 'dunkel', { c: 1, name: 'hals' })
    box([0, 24, 0], [8, 7, 7], 'blech', {
      c: 1,
      paint: { north: ['........', '.kkkkkk.', '.kckkck.', '.kckkck.', '.kkkkkk.', '........', '..k.k.k.'] },
    })
    box([0, 31, 0], [1, 3, 1], 'dunkel', { c: 1, name: 'antenne' })
    box([0, 34, 0], [2, 2, 2], 'rot', { c: 1, name: 'antenne_kugel' })
  })
  mirror(() =>
    bone('arm_left', [6.5, 21, 0], () => {
      box([5, 19, -2], [4, 4, 4], 'rot', { name: 'schulter_left' })
      box([5.5, 13, -1.5], [3, 6, 3], 'dunkel')
      box([5, 10, -2], [4, 3, 4], 'blech', { name: 'hand_left' })
    }),
  )
})
mirror(() =>
  bone('leg_left', [2.5, 11, 0], () => {
    box([1, 3, -1.5], [3, 8, 3], 'dunkel')
    box([0.5, 0, -3], [4, 3, 5], 'rot', { name: 'fuss_left' })
  }),
)

const s = a => ({ 0: [a, 0, 0], 0.5: [-a, 0, 0], 1: [a, 0, 0] })
anim(
  'animation.roboter.walk',
  { loop: true, len: 1 },
  {
    arm_left: { rot: s(30) },
    arm_right: { rot: s(-30) },
    leg_left: { rot: s(-28) },
    leg_right: { rot: s(28) },
    head: { rot: { 0: [0, 6, 0], 0.5: [0, -6, 0], 1: [0, 6, 0] } },
  },
)
