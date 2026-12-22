import { createHash } from 'node:crypto';
import { latheGeo, triangulate } from './geometry.mjs';
import { STYLES } from './shade.mjs';
import { color, fail, isNum, known, r4, rng, vec } from './util.mjs';

export const FACES = ['north', 'east', 'south', 'west', 'up', 'down'];
// box = Box-UV, group = Cubes müssen in einem Bone liegen
export const FORMATS = {
	free: { mesh: true, anim: true },
	bedrock: { anim: true, group: true },
	bedrock_block: { group: true, max: 30 },
	java_block: { java: true },
	modded_entity: { anim: true, group: true, box: true },
};

export function createModel(defaultName) {
	const state = {
		name: defaultName,
		format: 'free',
		res: 1,
		elements: [],
		groups: [],
		anims: [],
		mats: new Map(),
		pal: {},
		warn: [],
	};
	const root = { children: [] };
	let parent = root,
		flip = false,
		uid = 0;
	const rnd = rng(1),
		boneNames = new Set();
	const uuid = () => {
		const h = createHash('md5')
			.update(state.name + '/' + uid++)
			.digest('hex');
		return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20)}`;
	};
	const fx = p => (flip ? [r4(-p[0]), p[1], p[2]] : p);
	const frot = r => (flip ? [r[0], r4(-r[1]), r4(-r[2])] : r);
	const swapName = n => {
		const m = n.replace(
			/left|right|Left|Right|_l$|_r$|_L$|_R$/,
			x =>
				({
					left: 'right',
					right: 'left',
					Left: 'Right',
					Right: 'Left',
					_l: '_r',
					_r: '_l',
					_L: '_R',
					_R: '_L',
				})[x],
		);
		return m === n ? n + '_m' : m;
	};
	const fname = n => (flip ? swapName(n) : n);
	const getMat = m => {
		if (state.mats.has(m)) return state.mats.get(m);
		if (typeof m === 'string' && m[0] === '#') {
			api.mat(m, m);
			return state.mats.get(m);
		}
		fail(
			`Material ${JSON.stringify(m)} gibt es nicht (vorhanden: ${[...state.mats.keys()].join(' ') || 'keine'})`,
		);
	};
	const push = el => {
		el.uuid = uuid();
		state.elements.push(el);
		parent.children.push(el.uuid);
		el.parent = parent;
		return el;
	};

	function addMesh(kind, pos, V, F, mat, o) {
		if (!FORMATS[state.format].mesh)
			fail(`${kind}() braucht format 'free'; '${state.format}' kann nur box()`);
		getMat(mat);
		let P = V;
		if (o.axis === 'x') P = V.map(([x, y, z]) => [y, -x, z]);
		else if (o.axis === 'z') P = V.map(([x, y, z]) => [x, -z, y]);
		else if (o.axis && o.axis !== 'y') fail(`${kind}: axis muss x, y oder z sein`);
		if (flip) {
			P = P.map(([x, y, z]) => [-x, y, z]);
			F = F.map(f => [...f].reverse());
		}
		const base = fx(vec(pos, `${kind}: Position`)),
			piv = o.piv ? fx(vec(o.piv, 'piv')) : base;
		push({
			type: 'mesh',
			name: fname(o.name ?? kind),
			origin: piv,
			rotation: frot(vec(o.rot ?? [0, 0, 0], 'rot')),
			shading: o.smooth ? 'smooth' : 'flat',
			V: P.map(p => p.map((v, i) => r4(v + base[i] - piv[i]))),
			F,
			mat,
		});
	}
	const MESH_OPTIONS = ['name', 'rot', 'piv', 'axis', 'smooth'];
	const sidesOf = (o, d) => {
		const s = o.sides ?? d;
		if (!Number.isInteger(s) || s < 3 || s > 128) fail('sides muss 3-128 sein');
		return s;
	};

	const api = {
		model(name, o = {}) {
			known(o, ['format', 'res', 'out'], 'model');
			if (o.out) state.out = String(o.out);
			if (state.elements.length || state.groups.length) fail('model() muss als erstes stehen');
			state.name = String(name);
			if (o.format)
				state.format = FORMATS[o.format]
					? o.format
					: fail(`format "${o.format}" unbekannt (${Object.keys(FORMATS).join(' ')})`);
			if (o.res)
				state.res =
					Number.isInteger(o.res) && o.res > 0 && o.res <= 16
						? o.res
						: fail('res muss 1-16 sein (Pixel pro Einheit)');
		},
		mat(name, col, o = {}) {
			known(o, ['style', 'noise', 'edge', 'px'], 'mat');
			if (o.style && !STYLES.includes(o.style)) fail(`style "${o.style}" unbekannt (${STYLES.join(' ')})`);
			state.mats.set(name, {
				rgba: color(col),
				style: o.style ?? 'noise',
				noise: o.noise ?? 0.06,
				edge: o.edge ?? 0.1,
				px: o.px,
			});
			return name;
		},
		pal(o) {
			for (const k in o) state.pal[k] = color(o[k]);
		},
		bone(name, piv, a, b) {
			const fn = b ?? a,
				rot = b ? a : [0, 0, 0];
			if (typeof fn !== 'function') fail(`bone "${name}": letztes Argument muss eine Funktion sein`);
			const n = fname(name);
			if (boneNames.has(n.toLowerCase())) fail(`bone "${n}" gibt es schon`);
			boneNames.add(n.toLowerCase());
			const g = {
				name: n,
				uuid: uuid(),
				origin: fx(vec(piv, `bone "${n}": Pivot`)),
				rotation: frot(vec(rot, 'rot')),
				children: [],
				parent,
			};
			state.groups.push(g);
			parent.children.push(g);
			const old = parent;
			parent = g;
			try {
				fn();
			} finally {
				parent = old;
			}
		},
		mirror(fn) {
			if (flip) fail('mirror() nicht verschachteln');
			const s = rnd.get();
			fn();
			rnd.set(s);
			flip = true;
			try {
				fn();
			} finally {
				flip = false;
			}
		},
		box(pos, size, mat, o = {}) {
			known(o, ['name', 'rot', 'piv', 'inflate', 'c', 'faces', 'paint'], 'box');
			const p = vec(pos, 'box: Position'),
				s = vec(size, 'box: Größe');
			if (s.some(v => v < 0)) fail(`box: negative Größe ${JSON.stringify(size)}`);
			if (s.filter(v => v === 0).length > 1) fail('box: höchstens eine Seite darf 0 sein');
			let from = o.c ? [p[0] - s[0] / 2, p[1], p[2] - s[2] / 2] : p,
				to = from.map((v, i) => v + s[i]);
			let piv = o.piv ? vec(o.piv, 'piv') : from.map((v, i) => (v + to[i]) / 2);
			if (flip) {
				[from, to] = [
					[-to[0], from[1], from[2]],
					[-from[0], to[1], to[2]],
				];
				piv = fx(piv);
			}
			const mats = {},
				paint = {};
			const target = k =>
				k === 'all'
					? FACES
					: k === 'side'
						? FACES.slice(0, 4)
						: FACES.includes(k)
							? [k]
							: fail(`Seite "${k}" unbekannt (${FACES.join(' ')} side all)`);
			const sw = f => (flip ? ({ east: 'west', west: 'east' }[f] ?? f) : f);
			for (const f of FACES) mats[f] = mat;
			for (const k in o.faces ?? {}) for (const f of target(k)) mats[sw(f)] = o.faces[k];
			for (const f in mats) if (mats[f] !== null) getMat(mats[f]);
			for (const k in o.paint ?? {}) {
				const rows = (Array.isArray(o.paint[k]) ? o.paint[k] : String(o.paint[k]).split('/')).map(r => [
					...r,
				]);
				for (const row of rows)
					for (const ch of row)
						if (ch !== '.' && ch !== ' ' && !state.pal[ch]) fail(`paint: Zeichen "${ch}" fehlt in pal()`);
				for (const f of target(k)) paint[sw(f)] = flip ? rows.map(r => [...r].reverse()) : rows;
			}
			push({
				type: 'cube',
				name: fname(o.name ?? (parent.name ? (flip ? swapName(parent.name) : parent.name) : 'box')),
				from: from.map(r4),
				to: to.map(r4),
				origin: piv.map(r4),
				rotation: frot(vec(o.rot ?? [0, 0, 0], 'rot')),
				inflate: o.inflate ?? 0,
				mats,
				paint,
			});
		},
		lathe(pos, profile, mat, o = {}) {
			known(o, [...MESH_OPTIONS, 'sides', 'closed'], 'lathe');
			if (!Array.isArray(profile) || profile.length < 2)
				fail('lathe: Profil braucht mindestens 2 Punkte [r,y]');
			addMesh(
				'lathe',
				pos,
				...latheGeo(
					profile.map(p => vec(p, 'lathe: Profilpunkt', 2)),
					sidesOf(o, 12),
					o.closed,
				),
				mat,
				o,
			);
		},
		cyl(pos, r, h, mat, o = {}) {
			known(o, [...MESH_OPTIONS, 'sides', 'r2'], 'cyl');
			if (!(r >= 0 && h > 0)) fail('cyl: r und h müssen positiv sein');
			addMesh(
				'cyl',
				pos,
				...latheGeo(
					[
						[0, 0],
						[r, 0],
						[o.r2 ?? r, h],
						[0, h],
					].filter((p, i, a) => !i || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]),
					sidesOf(o, 12),
				),
				mat,
				o,
			);
		},
		ball(pos, r, mat, o = {}) {
			known(o, [...MESH_OPTIONS, 'sides', 'rings'], 'ball');
			const R = isNum(r) ? [r, r, r] : vec(r, 'ball: Radius'),
				n = o.rings ?? 8;
			const prof = Array.from({ length: n + 1 }, (_, i) => {
				const a = (Math.PI * i) / n;
				return [i % n ? Math.sin(a) : 0, -Math.cos(a)];
			});
			const [V, F] = latheGeo(prof, sidesOf(o, 12));
			addMesh(
				'ball',
				pos,
				V.map(p => p.map((v, i) => v * R[i])),
				F,
				mat,
				o,
			);
		},
		torus(pos, R, r, mat, o = {}) {
			known(o, [...MESH_OPTIONS, 'sides', 'seg'], 'torus');
			const n = o.seg ?? 6;
			addMesh(
				'torus',
				pos,
				...latheGeo(
					Array.from({ length: n }, (_, i) => {
						const a = (i / n) * Math.PI * 2;
						return [R + r * Math.cos(a), r * Math.sin(a)];
					}),
					sidesOf(o, 16),
					true,
				),
				mat,
				o,
			);
		},
		poly(pos, pts, depth, mat, o = {}) {
			known(o, MESH_OPTIONS, 'poly');
			const P = pts.map(p => vec(p, 'poly: Punkt', 2)),
				n = P.length;
			if (n < 3 || !(depth > 0)) fail('poly: mindestens 3 Punkte und Tiefe > 0');
			const tri = triangulate(P);
			const ccw =
				P.reduce((s, p, i) => {
					const q = P[(i + 1) % n];
					return s + p[0] * q[1] - q[0] * p[1];
				}, 0) > 0;
			const V = [...P.map(([x, y]) => [x, y, -depth / 2]), ...P.map(([x, y]) => [x, y, depth / 2])];
			const F = [...tri.map(t => t.map(i => i + n)), ...tri.map(t => [...t].reverse())];
			for (let i = 0; i < n; i++) {
				const j = (i + 1) % n,
					f = [i, j, j + n, i + n];
				F.push(ccw ? f : f.reverse());
			}
			addMesh('poly', pos, V, F, mat, o);
		},
		mesh(pos, verts, faces, mat, o = {}) {
			known(o, MESH_OPTIONS, 'mesh');
			const V = verts.map(p => vec(p, 'mesh: Punkt'));
			faces.forEach(f => {
				if (f.length < 3 || f.length > 4 || f.some(i => !V[i]))
					fail(`mesh: Fläche ${JSON.stringify(f)} braucht 3-4 gültige Punkt-Indizes`);
			});
			addMesh('mesh', pos, V, faces, mat, o);
		},
		loc(name, pos) {
			push({ type: 'locator', name: fname(name), position: fx(vec(pos, 'loc')), rotation: [0, 0, 0] });
		},
		anim(name, o, tracks) {
			known(o, ['len', 'loop', 'ease'], 'anim');
			if (!FORMATS[state.format].anim) fail(`format '${state.format}' kann keine Animationen`);
			state.anims.push({ name, o, tracks });
		},
		rnd: (a = 1, b) => (b === undefined ? rnd() * a : a + rnd() * (b - a)),
	};
	return { state, api, root, uuid };
}
