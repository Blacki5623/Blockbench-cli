import { cross, dot, norm, normal, sub } from './geometry.mjs';
import { FACES, FORMATS } from './model.mjs';
import { png } from './png.mjs';
import { shade } from './shade.mjs';
import { color, fail, isNum, r4, rng } from './util.mjs';

export function compile({ state, root, uuid }) {
	const F = FORMATS[state.format],
		res = state.res,
		tiles = [];
	if (!state.elements.length) fail('Modell ist leer');

	if (F.group && root.children.some(c => typeof c === 'string')) {
		const loose = root.children.filter(c => typeof c === 'string');
		let name = 'root';
		while (state.groups.some(g => g.name.toLowerCase() === name)) name += '_';
		const g = { name, uuid: uuid(), origin: [0, 0, 0], rotation: [0, 0, 0], children: loose, parent: root };
		state.groups.unshift(g);
		root.children = [g, ...root.children.filter(c => typeof c !== 'string')];
		state.elements.forEach(e => {
			if (loose.includes(e.uuid)) e.parent = g;
		});
	}

	// Texturkacheln sammeln
	for (const e of state.elements) {
		if (e.type === 'cube') {
			const s = e.to.map((v, i) => v - e.from[i]);
			const dims = {
				north: [s[0], s[1]],
				south: [s[0], s[1]],
				east: [s[2], s[1]],
				west: [s[2], s[1]],
				up: [s[0], s[2]],
				down: [s[0], s[2]],
			};
			if (F.box) {
				if (s.some(v => v % 1))
					state.warn.push(`${e.name}: ${state.format} nutzt Box-UV, Größe ${s.map(r4)} besser ganzzahlig`);
				const [w, h, d] = s.map(Math.floor);
				tiles.push((e.net = { w: Math.max(1, 2 * (w + d)) * res, h: Math.max(1, d + h) * res }));
				e.rect = {
					east: [0, d, d, h],
					west: [d + w, d, d, h],
					up: [d + w, d, -w, -d],
					down: [d + 2 * w, 0, -w, d],
					south: [2 * d + w, d, w, h],
					north: [d, d, w, h],
				};
			} else {
				e.tile = {};
				for (const f of FACES) {
					if (e.mats[f] === null || dims[f].some(v => v <= 0)) continue;
					tiles.push(
						(e.tile[f] = {
							w: Math.max(1, Math.round(dims[f][0] * res)),
							h: Math.max(1, Math.round(dims[f][1] * res)),
						}),
					);
				}
			}
		} else if (e.type === 'mesh') {
			e.F = e.F.filter(f => Math.hypot(...normal(f.map(i => e.V[i]))) > 1e-6);
			e.tile = e.F.map(f => {
				const p = f.map(i => e.V[i]),
					n = norm(normal(p));
				const y = Math.abs(n[1]) > 0.95 ? [0, 0, -1] : [0, 1, 0];
				const up = norm(
						sub(
							y,
							n.map(v => v * dot(y, n)),
						),
					),
					right = cross(up, n);
				const uv = p.map(q => [dot(q, right), -dot(q, up)]);
				const lo = [0, 1].map(k => Math.min(...uv.map(q => q[k]))),
					sz = [0, 1].map(k => Math.max(...uv.map(q => q[k])) - lo[k]);
				const t = {
					w: Math.max(1, Math.ceil(sz[0] * res - 0.01)),
					h: Math.max(1, Math.ceil(sz[1] * res - 0.01)),
				};
				t.uv = uv.map(q => [0, 1].map(k => (q[k] - lo[k]) / (sz[k] || 1)));
				tiles.push(t);
				return t;
			});
		}
	}

	// Atlas packen
	const order = [...tiles].sort((a, b) => b.h - a.h || b.w - a.w);
	const place = (W, H) => {
		let x = 0,
			y = 0,
			row = 0;
		for (const t of order) {
			if (t.w > W) return false;
			if (x + t.w > W) {
				x = 0;
				y += row;
				row = 0;
			}
			if (y + t.h > H) return false;
			t.x = x;
			t.y = y;
			x += t.w;
			row = Math.max(row, t.h);
		}
		return true;
	};
	let W = 16,
		H = 16;
	while (!place(W, H)) {
		if (W > H) H *= 2;
		else W *= 2;
		if (W > 8192) fail('Textur zu groß (>8192px): res oder Modell verkleinern');
	}
	if (F.java) {
		H = W;
		if (state.elements.some(e => e.type === 'cube' && [...e.from, ...e.to].some(v => v < -16 || v > 32)))
			state.warn.push('java_block: Cubes müssen zwischen -16 und 32 liegen');
	}
	if (W > 2048) state.warn.push(`Textur ist ${W}x${H}px, kleineres res wäre leichter`);

	// Textur malen
	const px = Buffer.alloc(W * H * 4);
	let seed = 7;
	const draw = (x0, y0, w, h, fx, fy, mname, face, paint) => {
		const m = state.mats.get(mname),
			rnd = rng(seed++ * 7919);
		for (let j = 0; j < h; j++)
			for (let i = 0; i < w; i++) {
				const f = shade(m, i, j, w, h, rnd, face);
				let c = m.rgba.map((v, k) => (k < 3 ? v * f : v));
				if (m.px) {
					const r = m.px(i, j, w, h, face, rnd);
					if (r) c = color(r);
				}
				if (paint) {
					const row = paint[Math.floor(((j + 0.5) / h) * paint.length)],
						ch = row?.[Math.floor(((i + 0.5) / w) * row.length)];
					if (ch && state.pal[ch]) c = state.pal[ch];
				}
				const o = ((y0 + (fy ? h - 1 - j : j)) * W + x0 + (fx ? w - 1 - i : i)) * 4;
				for (let k = 0; k < 4; k++) px[o + k] = Math.max(0, Math.min(255, Math.round(c[k])));
			}
	};
	const u = v => r4(v / res),
		elements = [];
	for (const e of state.elements) {
		const out = { name: e.name, type: e.type, uuid: e.uuid };
		if (e.type === 'cube') {
			Object.assign(out, { box_uv: !!F.box, from: e.from, to: e.to, autouv: 0, color: 0, origin: e.origin });
			if (e.rotation.some(Boolean)) out.rotation = e.rotation;
			if (e.inflate) out.inflate = e.inflate;
			if (F.box) out.uv_offset = [u(e.net.x), u(e.net.y)];
			out.faces = {};
			for (const f of FACES) {
				if (F.box) {
					const [rx, ry, rw, rh] = e.rect[f],
						mt = e.mats[f];
					const x = e.net.x + rx * res,
						y = e.net.y + ry * res,
						w = rw * res,
						h = rh * res;
					if (mt !== null && w && h)
						draw(
							Math.min(x, x + w),
							Math.min(y, y + h),
							Math.abs(w),
							Math.abs(h),
							w < 0,
							h < 0,
							mt,
							f,
							e.paint[f],
						);
					out.faces[f] = { uv: [u(x), u(y), u(x + w), u(y + h)], texture: 0 };
				} else {
					const t = e.tile[f];
					if (t) draw(t.x, t.y, t.w, t.h, false, false, e.mats[f], f, e.paint[f]);
					out.faces[f] = t
						? { uv: [u(t.x), u(t.y), u(t.x + t.w), u(t.y + t.h)], texture: 0 }
						: { uv: [0, 0, 0, 0], texture: null };
				}
			}
		} else if (e.type === 'mesh') {
			const k = i => 'v' + i.toString(36);
			Object.assign(out, {
				color: 0,
				origin: e.origin,
				rotation: e.rotation,
				shading: e.shading,
				vertices: {},
				faces: {},
			});
			e.V.forEach((v, i) => {
				out.vertices[k(i)] = v;
			});
			e.F.forEach((f, i) => {
				const t = e.tile[i],
					uv = {};
				draw(t.x, t.y, t.w, t.h, false, false, e.mat, '', null);
				f.forEach((vi, j) => {
					uv[k(vi)] = [u(t.x + 0.02 + t.uv[j][0] * (t.w - 0.04)), u(t.y + 0.02 + t.uv[j][1] * (t.h - 0.04))];
				});
				out.faces['f' + i.toString(36)] = { uv, vertices: f.map(k), texture: 0 };
			});
		} else Object.assign(out, { position: e.position, rotation: e.rotation });
		elements.push(out);
	}

	const animations = state.anims.map(({ name, o, tracks }) => {
		let len = 0;
		const animators = {};
		for (const bn in tracks) {
			const g =
				state.groups.find(x => x.name === bn) ??
				fail(`anim "${name}": bone "${bn}" gibt es nicht (${state.groups.map(x => x.name).join(' ')})`);
			const keyframes = [];
			for (const ch in tracks[bn]) {
				const channel =
					{ rot: 'rotation', pos: 'position', scale: 'scale', lrot: 'rotation', lpos: 'position' }[ch] ??
					fail(`anim "${name}": Kanal "${ch}" unbekannt (rot pos scale lrot lpos)`);
				for (const t in tracks[bn][ch]) {
					if (!(+t >= 0)) fail(`anim "${name}": Zeit "${t}" ungültig`);
					let v = tracks[bn][ch][t];
					if (ch === 'scale' && !Array.isArray(v)) v = [v, v, v];
					if (!Array.isArray(v) || v.length !== 3 || !v.every(x => isNum(x) || typeof x === 'string'))
						fail(`anim "${name}" ${bn}.${ch}[${t}]: [x,y,z] erwartet`);
					len = Math.max(len, +t);
					keyframes.push({
						channel,
						data_points: [{ x: String(v[0]), y: String(v[1]), z: String(v[2]) }],
						uuid: uuid(),
						time: +t,
						color: -1,
						uniform: channel === 'scale' && v[0] === v[1] && v[1] === v[2],
						interpolation: o.ease === 'linear' || ch === 'scale' || ch[0] === 'l' ? 'linear' : 'catmullrom',
					});
				}
			}
			animators[g.uuid] = { name: g.name, type: 'bone', keyframes };
		}
		return {
			uuid: uuid(),
			name,
			loop: o.loop === true ? 'loop' : o.loop || 'once',
			override: false,
			length: o.len ?? len,
			snapping: 24,
			selected: false,
			animators,
		};
	});

	const tree = c =>
		typeof c === 'string' ? c : { uuid: c.uuid, isOpen: false, children: c.children.map(tree) };
	const model = {
		meta: { format_version: '5.0', model_format: state.format, box_uv: !!F.box, bbmini: true },
		name: state.name,
		model_identifier: state.name.toLowerCase().replace(/[^a-z0-9_.]+/g, '_'),
		resolution: { width: u(W), height: u(H) },
		elements,
		groups: state.groups.map(g => ({
			name: g.name,
			uuid: g.uuid,
			origin: g.origin,
			rotation: g.rotation,
			color: 0,
			export: true,
			visibility: true,
			isOpen: false,
			children: [],
		})),
		outliner: root.children.map(tree),
		textures: [
			{
				name: state.name + '.png',
				id: '0',
				uuid: uuid(),
				width: W,
				height: H,
				uv_width: u(W),
				uv_height: u(H),
				particle: true,
				internal: true,
				saved: false,
				source: 'data:image/png;base64,' + png(W, H, px).toString('base64'),
			},
		],
	};
	if (animations.length) model.animations = animations;
	zfight(state);
	return { model, tex: `${W}x${H}` };
}

// Sucht überlappende Flächen auf derselben Ebene, die im Spiel flackern würden
function zfight(state) {
	const c = state.elements.filter(e => e.type === 'cube' && !e.rotation.some(Boolean)).slice(0, 1500),
		hits = [];
	const lo = (e, k) => e.from[k] - e.inflate,
		hi = (e, k) => e.to[k] + e.inflate;
	const N = [
		['west', 'east'],
		['down', 'up'],
		['north', 'south'],
	];
	for (let i = 0; i < c.length; i++)
		for (let j = i + 1; j < c.length; j++) {
			const a = c[i],
				b = c[j];
			if (a.parent !== b.parent) continue;
			for (let k = 0; k < 3; k++) {
				const o = [0, 1, 2].filter(x => x !== k);
				if (!o.every(x => Math.min(hi(a, x), hi(b, x)) - Math.max(lo(a, x), lo(b, x)) > 1e-3)) continue;
				for (const [s, f] of [
					[0, lo],
					[1, hi],
				])
					if (Math.abs(f(a, k) - f(b, k)) < 1e-3 && a.mats[N[k][s]] !== b.mats[N[k][s]])
						hits.push(`${a.name}/${b.name} (${N[k][s]})`);
			}
		}
	if (hits.length)
		state.warn.push(
			`${hits.length}x Flächen flackern (gleiche Ebene): ${hits.slice(0, 4).join(', ')}${hits.length > 4 ? ' ...' : ''}`,
		);
}
