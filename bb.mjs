#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { compile } from './src/compile.mjs';
import { createModel } from './src/model.mjs';
import { BBError, fail, r4 } from './src/util.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

function build(arg, open) {
	const file =
		[arg, arg + '.js', path.join(ROOT, 'models', arg + '.js')].find(
			f => fs.existsSync(f) && fs.statSync(f).isFile(),
		) ?? fail(`Skript "${arg}" nicht gefunden (erwartet models/${arg}.js)`);
	const base = path.basename(file, path.extname(file)),
		ctx = createModel(base);
	const run = f => {
		ctx.api.use = n => run(path.join(path.dirname(f), n + '.js'));
		if (!fs.existsSync(f)) fail(`use: ${f} nicht gefunden`);
		const names = Object.keys(ctx.api);
		return vm.runInThisContext(
			`(function(${names.join(',')}){${fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')}\n})`,
			{ filename: f },
		)(...names.map(n => ctx.api[n]));
	};
	run(file);
	const { model, tex } = compile(ctx),
		state = ctx.state;

	const rel = state.out ?? 'out',
		dir = path.join(ROOT, rel),
		out = path.join(dir, base + '.bbmodel');
	fs.mkdirSync(dir, { recursive: true });
	// In Blockbench bearbeitete Dateien nicht überschreiben
	if (fs.existsSync(out)) {
		let mine = false;
		try {
			mine = JSON.parse(fs.readFileSync(out, 'utf8')).meta?.bbmini === true;
		} catch {}
		if (!mine) {
			let n = 1;
			while (fs.existsSync(path.join(dir, `${base}.hand${n}.bbmodel`))) n++;
			fs.renameSync(out, path.join(dir, `${base}.hand${n}.bbmodel`));
			state.warn.push(`Datei war in Blockbench bearbeitet, gesichert als ${rel}/${base}.hand${n}.bbmodel`);
		}
	}
	fs.writeFileSync(out, JSON.stringify(model));
	const count = t => state.elements.filter(e => e.type === t).length;
	console.log(
		`OK ${rel}/${base}.bbmodel | ${state.format} | ${count('cube')} cubes ${count('mesh')} meshes ${state.groups.length} bones ${state.anims.length} anims | tex ${tex}`,
	);
	state.warn.forEach(w => console.log('WARN ' + w));
	if (open) {
		const exe = path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Blockbench', 'Blockbench.exe');
		if (!fs.existsSync(exe)) fail('Blockbench.exe nicht gefunden');
		spawn(exe, [out], { detached: true, stdio: 'ignore' }).unref();
	}
}

function info(file) {
	const f =
		[file, path.join(ROOT, 'out', file + '.bbmodel')].find(x => fs.existsSync(x)) ??
		fail(`"${file}" nicht gefunden`);
	const m = JSON.parse(fs.readFileSync(f, 'utf8'));
	const els = new Map((m.elements ?? []).map(e => [e.uuid, e])),
		gs = new Map((m.groups ?? []).map(g => [g.uuid, g]));
	const n = a => (a ?? []).map(r4).join(','),
		rot = e => (e.rotation?.some(Boolean) ? ` rot ${n(e.rotation)}` : '');
	console.log(
		`${m.name} | ${m.meta?.model_format} | tex ${(m.textures ?? []).map(t => `${t.name} ${t.width}x${t.height}`).join(', ')}`,
	);
	const walk = (c, d) => {
		const pad = ' '.repeat(d);
		if (typeof c === 'string') {
			const e = els.get(c);
			if (!e) return;
			if (e.from)
				console.log(`${pad}${e.name} [${n(e.from)}] size [${n(e.to.map((v, i) => v - e.from[i]))}]${rot(e)}`);
			else
				console.log(
					`${pad}${e.name} <${e.type}> [${n(e.origin ?? e.position)}]${e.vertices ? ` ${Object.keys(e.vertices).length}v` : ''}${rot(e)}`,
				);
		} else {
			const g = { ...c, ...gs.get(c.uuid) };
			console.log(`${pad}${g.name}: piv [${n(g.origin)}]${rot(g)}`);
			(c.children ?? []).forEach(x => walk(x, d + 1));
		}
	};
	(m.outliner ?? []).forEach(c => walk(c, 0));
	(m.animations ?? []).forEach(a =>
		console.log(
			`anim ${a.name} ${a.length}s ${a.loop}: ${Object.values(a.animators ?? {})
				.map(x => x.name)
				.join(' ')}`,
		),
	);
}

const args = process.argv.slice(2),
	open = args.includes('--open'),
	[cmd, target] = args.filter(a => a !== '--open');
try {
	if (!cmd)
		console.log(
			'node bb.mjs <name> [--open]   baut models/<name>.js -> out/<name>.bbmodel\nnode bb.mjs info <name|datei>  zeigt ein .bbmodel als kurzen Text',
		);
	else if (cmd === 'info' && target) info(target);
	else build(cmd, open);
} catch (e) {
	const line = String(e.stack).match(/([^\\/(\n]+\.js):(\d+)/);
	console.log(
		`FEHLER ${line ? `${line[1]}:${line[2]} ` : ''}${e instanceof BBError ? '' : e.name + ': '}${e.message}`,
	);
	process.exitCode = 1;
}
