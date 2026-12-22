export const STYLES = ['noise', 'flat', 'metal', 'wood', 'stone', 'brick', 'cloth', 'grad'];

// Helligkeit eines Pixels je nach Stil
export function shade(m, x, y, w, h, rnd, edge) {
	const n = (rnd() - 0.5) * 2 * m.noise;
	let f = 1 + n;
	switch (m.style) {
		case 'flat':
			return 1;
		case 'metal':
			f = 1 + n * 0.4 + 0.14 * (1 - ((x + y) / Math.max(1, w + h - 2)) * 2) + ((x + y) % 9 === 3 ? 0.1 : 0);
			break;
		case 'wood':
			f = 1 + n * 0.5 + [0, -0.1, 0.04, -0.05, 0.07][(x + (rnd() < 0.08 ? 1 : 0)) % 5];
			break;
		case 'stone':
			f = 1 + n * 1.6 + (rnd() < 0.07 ? -0.2 : 0);
			break;
		case 'brick': {
			const row = Math.floor(y / 4);
			if (y % 4 === 3 || (x + (row % 2) * 4) % 8 === 7) return 0.62 + n;
			break;
		}
		case 'cloth':
			f = 1 + n * 0.5 + ((x + y) % 2 ? 0.04 : -0.04);
			break;
		case 'grad':
			f = 1.15 + n * 0.3 - 0.35 * (h > 1 ? y / (h - 1) : 0.5);
			break;
	}
	if (edge && m.edge && w > 3 && h > 3) {
		if (y === h - 1 || x === w - 1) f -= m.edge;
		else if (y === 0 || x === 0) f += m.edge * 0.7;
	}
	return f;
}
