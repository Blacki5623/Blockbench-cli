export class BBError extends Error {}
export const fail = msg => {
	throw new BBError(msg);
};
export const r4 = n => Math.round(n * 1e4) / 1e4 || 0;
export const isNum = n => typeof n === 'number' && Number.isFinite(n);
export const vec = (v, what, n = 3) =>
	Array.isArray(v) && v.length === n && v.every(isNum)
		? v.map(r4)
		: fail(`${what} muss [${'x,y,z'.slice(0, n * 2 - 1)}] mit Zahlen sein, ist ${JSON.stringify(v)}`);
export const known = (o, keys, what) => {
	for (const k in o)
		if (!keys.includes(k)) fail(`${what}: unbekannte Option "${k}" (erlaubt: ${keys.join(' ')})`);
};

export function color(c) {
	const m = typeof c === 'string' && c.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
	if (!m) fail(`Farbe ${JSON.stringify(c)} ungültig, erwartet #rgb, #rrggbb oder #rrggbbaa`);
	const h = m[1].length < 5 ? [...m[1]].map(x => x + x).join('') : m[1];
	return [0, 2, 4, 6].map(i => (i < h.length ? parseInt(h.substr(i, 2), 16) : 255));
}
export function rng(seed) {
	let s = seed >>> 0;
	const f = () => {
		s = (s + 0x6d2b79f5) >>> 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	f.get = () => s;
	f.set = v => {
		s = v;
	};
	return f;
}
