import { fail } from './util.mjs';

export const sub = (a, b) => a.map((v, i) => v - b[i]);
export const cross = (a, b) => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0],
];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm = a => {
	const l = Math.hypot(...a) || 1;
	return a.map(v => v / l);
};
// Newell-Verfahren, geht auch bei leicht krummen Vierecken
export function normal(p) {
	const n = [0, 0, 0];
	p.forEach((a, i) => {
		const b = p[(i + 1) % p.length];
		n[0] += (a[1] - b[1]) * (a[2] + b[2]);
		n[1] += (a[2] - b[2]) * (a[0] + b[0]);
		n[2] += (a[0] - b[0]) * (a[1] + b[1]);
	});
	return n;
}
// Dreht die Flächen so, dass die Normalen nach außen zeigen
function outward(V, F) {
	let vol = 0;
	for (const f of F) for (let i = 1; i < f.length - 1; i++) vol += dot(V[f[0]], cross(V[f[i]], V[f[i + 1]]));
	return vol < 0 ? F.map(f => [...f].reverse()) : F;
}

export function latheGeo(profile, sides, closed) {
	const V = [],
		rings = profile.map(([r, y]) => {
			if (Math.abs(r) < 1e-6) {
				V.push([0, y, 0]);
				return [V.length - 1];
			}
			return Array.from({ length: sides }, (_, i) => {
				const a = ((i + 0.5) / sides) * Math.PI * 2;
				V.push([r * Math.cos(a), y, r * Math.sin(a)]);
				return V.length - 1;
			});
		});
	const F = [],
		at = (r, i) => r[r.length === 1 ? 0 : i % sides];
	for (let k = 0; k < rings.length - (closed ? 0 : 1); k++) {
		const a = rings[k],
			b = rings[(k + 1) % rings.length];
		for (let i = 0; i < sides; i++) {
			const f = [...new Set([at(a, i), at(b, i), at(b, i + 1), at(a, i + 1)])];
			if (f.length > 2) F.push(f);
		}
	}
	return [V, outward(V, F)];
}
// Ear Clipping
export function triangulate(pts) {
	const area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
	let idx = pts.map((_, i) => i),
		total = 0;
	pts.forEach((p, i) => {
		const q = pts[(i + 1) % pts.length];
		total += p[0] * q[1] - q[0] * p[1];
	});
	if (Math.abs(total) < 1e-9) fail('poly: Punkte haben keine Fläche');
	if (total < 0) idx.reverse();
	const out = [];
	while (idx.length > 3) {
		const n = idx.length;
		const e = idx.findIndex((b, i) => {
			const a = idx[(i + n - 1) % n],
				c = idx[(i + 1) % n];
			if (area(pts[a], pts[b], pts[c]) <= 1e-9) return false;
			return !idx.some(
				p =>
					p !== a &&
					p !== b &&
					p !== c &&
					area(pts[a], pts[b], pts[p]) >= 0 &&
					area(pts[b], pts[c], pts[p]) >= 0 &&
					area(pts[c], pts[a], pts[p]) >= 0,
			);
		});
		if (e < 0) fail('poly: Umriss überschneidet sich');
		out.push([idx[(e + n - 1) % n], idx[e], idx[(e + 1) % n]]);
		idx.splice(e, 1);
	}
	out.push(idx);
	return out;
}
