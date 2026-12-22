# blockbench-cli

Baut Blockbench-Modelle aus kleinen JavaScript-Dateien. Ein Skript rein, eine fertige `.bbmodel` mit Textur und Animationen raus. Blockbench muss dafür nicht laufen.

Braucht Node.js ab 22.2, sonst nichts.

## Benutzen

```
node bb.mjs schwert          baut models/schwert.js nach out/schwert.bbmodel
node bb.mjs schwert --open   baut und öffnet es in Blockbench (nur Windows)
node bb.mjs info schwert     zeigt den Aufbau eines Modells als Text
```

Wurde eine Datei in `out/` in Blockbench bearbeitet und gespeichert, wird sie beim nächsten Bauen umbenannt und nicht überschrieben.

Modellskripte sind normales JavaScript und werden beim Bauen ausgeführt. Fremde Skripte also vorher anschauen.

## Ein Modell

```js
model('kiste', { format: 'free', res: 2 })
mat('holz', '#8a5a2b', { style: 'wood' })
mat('eisen', '#9aa4ad', { style: 'metal' })

bone('kiste', [0, 0, 0], () => {
  box([0, 0, 0], [14, 9, 14], 'holz', { c: 1 })
  bone('deckel', [0, 9, 7], () => {
    box([0, 9, 0], [14, 5, 14], 'holz', { c: 1 })
    box([0, 7, -7.5], [2, 4, 1], 'eisen', { c: 1, name: 'schloss' })
  })
})

anim('auf', { loop: 'hold', len: 0.5 }, {
  deckel: { rot: { 0: [0, 0, 0], 0.5: [-90, 0, 0] } },
})
```

Vorne ist north (-z), y zeigt nach oben. 16 Einheiten sind ein Block, der Boden liegt bei y = 0. Positionen sind immer absolut, auch in Bones.

## Befehle

| Befehl | Zweck |
| --- | --- |
| `model(name, {format, res, out})` | Steht am Anfang. Formate: `free`, `bedrock`, `bedrock_block`, `java_block`, `modded_entity`. `res` = Pixel pro Einheit |
| `mat(name, farbe, {style, noise, edge, px})` | Material. Stile: `noise`, `flat`, `metal`, `wood`, `stone`, `brick`, `cloth`, `grad`. Mit `px` malt eine Funktion jeden Pixel selbst |
| `pal({k: '#111'})` | Farben für `paint` |
| `bone(name, pivot, [rot], fn)` | Bone, verschachtelbar |
| `mirror(fn)` | Baut den Inhalt und seine Spiegelung an x = 0, tauscht left/right in den Namen |
| `box(pos, größe, mat, {...})` | Quader. Optionen: `name`, `rot`, `piv`, `inflate`, `faces`, `paint`, `c: 1` (Position ist die Mitte unten) |
| `loc(name, pos)` | Locator |
| `anim(name, {loop, len, ease}, {...})` | Animation mit `rot`, `pos` und `scale` je Bone, Zeiten in Sekunden |
| `rnd(a, b)` | Zufallszahl, bei jedem Bauen gleich |
| `use(datei)` | Lädt ein anderes Skript aus demselben Ordner |

Nur im Format `free`:

| Befehl | Form |
| --- | --- |
| `cyl(pos, r, h, mat, {r2, sides})` | Zylinder, mit `r2: 0` ein Kegel |
| `ball(pos, r, mat, {sides, rings})` | Kugel oder Ellipsoid |
| `torus(pos, R, r, mat, {sides, seg})` | Ring |
| `lathe(pos, profil, mat, {sides, closed})` | Drehkörper |
| `poly(pos, punkte, tiefe, mat)` | Umriss mit Tiefe |
| `mesh(pos, punkte, flächen, mat)` | Freies Mesh |

Formen nehmen außerdem `name`, `rot`, `piv`, `axis` und `smooth`.

Beispiele liegen in `models/`.
