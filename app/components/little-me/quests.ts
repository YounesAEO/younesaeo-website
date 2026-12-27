// One act per side quest. Each is a scene: a function of time that returns a
// pose and whatever props are on stage. He stands at x = 0 with the quest's
// text ending about 13px to his left, so things happen to his right.

import type { Act } from './acts';
import {
	GREY,
	BLUE,
	INK,
	ORANGE,
	PEACH,
	SKY,
	YELLOW,
	Prop,
	SMOKE,
	RED,
	GREEN,
	bench,
	circ,
	dot,
	line,
	n,
	rect,
	txt,
} from './props';
import {
	HIP,
	Pose,
	V,
	aim,
	clamp,
	crouch,
	ease,
	joints,
	lerp,
	mix,
	pose,
	rcw,
} from './rig';

/* ------------------------------------------------------------- helpers --- */

type Shot = { pose: Pose; props?: Prop[]; outfit?: string };

// `outfit` is what he wears for the whole scene, unless the scene says
// otherwise frame by frame.
const scene =
	(dur: number, fn: (t: number, dt: number) => Shot, outfit?: string) =>
	(): Act =>
	(t, dt) => ({ outfit: t < dur - 0.25 ? outfit : undefined, ...fn(t, dt), done: t > dur });

// Eyes off the pointer, for the middle of an act.
const A = (o: Partial<Pose> = {}): Pose => pose({ gz: 0, ...o });

// 0 before a, 1 between a and b, 0 after, with soft edges.
const io = (t: number, a: number, b: number, f = 0.25) =>
	ease.io(clamp((t - a) / f)) * ease.io(clamp((b - t) / f));
const ramp = (t: number, a: number, len: number) => clamp((t - a) / len);
const between = (t: number, a: number, b: number) => t >= a && t < b;
const lv = (a: V, b: V, t: number): V => [
	lerp(a[0], b[0], t),
	lerp(a[1], b[1], t),
];
const sin = Math.sin;
const cos = Math.cos;
const PI = Math.PI;

// A run of poses, each taking over at its time with a short crossfade.
type Seg = [number, (t: number) => Pose];
function cuts(t: number, segs: Seg[], w = 0.18): Pose {
	let i = segs.length - 1;
	while (i > 0 && segs[i][0] > t) i--;
	const p = segs[i][1](t);
	if (i === 0) return p;
	const k = (t - segs[i][0]) / w;
	return k >= 1 ? p : mix(segs[i - 1][1](t), p, ease.io(k));
}

// Legs for walking or running on the spot.
const stride = (ph: number, h = HIP, amp = 3, lift = 2.5): Partial<Pose> => ({
	hy: h,
	fl: [-0.8 + amp * sin(ph), -h + lift * Math.max(0, cos(ph))],
	fr: [0.8 - amp * sin(ph), -h + lift * Math.max(0, -cos(ph))],
});

const still = () => pose();
const TADA: Partial<Pose> = { hl: [-6.5, 6], hr: [6.5, 6] };
// Sat on a bench, feet just off the ground.
const SIT: Partial<Pose> = {
	hy: 7.6,
	turn: 1,
	fl: [4.4, -5.9],
	fr: [6.8, -5.7],
	hl: [-5.6, -9.2],
	hr: [4.6, -7.6],
};
const swing = (t: number): Partial<Pose> => ({
	fl: [4.4 + 1.3 * sin(t * 2.4), -5.9 + 0.4 * cos(t * 2.4)],
	fr: [6.8 + 1.3 * sin(t * 2.4 + 2.2), -5.7 + 0.4 * cos(t * 2.4 + 2.2)],
});
// Sitting with his legs out to the right.
const SIT_R: Partial<Pose> = {
	hy: 1.9,
	lean: -0.15,
	fl: [8.6, -0.9],
	fr: [10, -0.9],
	hl: [-2.6, -8.7],
	hr: [3, -5.5],
};

const STAR =
	'M0 -3Q0.4 -0.4 3 0Q0.4 0.4 0 3Q-0.4 0.4 -3 0Q-0.4 -0.4 0 -3Z';
const star = (x: number, y: number, s: number, o = 1): Prop => ({
	d: STAR,
	x,
	y,
	s,
	o,
	fill: ORANGE,
	stroke: 'none',
});

const notes = (t: number, x: number, y: number, o: number): Prop[] =>
	[0, 1, 2].map((i) => {
		const ph = (t * 0.55 + i / 3) % 1;
		return txt(
			i % 2 ? '♪' : '♫',
			x + i * 3.5 + sin(ph * 7) * 1.2,
			y + ph * 14,
			sin(PI * ph) * o,
			5
		);
	});

// Something worn on the head: it turns with him.
const wear = (p: Pose, d: string, o: Partial<Prop> = {}): Prop => {
	const j = joints(p);
	return { d, x: j.head[0], y: j.head[1], r: j.angle, ...o };
};

// Another person, drawn with the same skeleton.
const person = (p: Pose, x: number, o: number): Prop[] => [{ who: p, x, o }];

/* ----------------------------------------------- ride a motorbike (done) --- */

const MOTO =
	circ(0, -2.6, 2.6) +
	circ(11, -2.6, 2.6) +
	'M0 -2.6L4 -6.2H8.6L11 -2.6M8.6 -6.2L7.6 -10h2.2M1.4 -6.9h4.8';

// He has done this one, so: a wheelie.
const motorbike = scene(3.6, (t) => {
	const k = io(t, 0.05, 3.3);
	const th = -0.55 * io(t, 1, 2.7, 0.35);
	const j = sin(t * 70) * 0.2 * k;
	const T = (v: V): V => {
		const r = rcw([v[0] * 1.4, v[1] * 1.4], th);
		return [r[0] - 7, r[1] + j];
	};
	const hip = T([4.2, 7.6]);
	const p = aim(
		A({ hx: hip[0], hy: hip[1], rot: th, lean: 0.5, eye: [0.7, 0.1] }),
		{ hl: T([8.4, 10]), hr: T([9.2, 10]), fl: T([4.4, 3]), fr: T([5.6, 3]) }
	);
	return {
		pose: mix(pose(), p, k),
		props: [{ d: MOTO, x: -7, y: j, r: th, s: 1.4, o: k, w: 1.3 }],
	};
}, 'biker');

/* ------------------------------------------------- twinkle twinkle (piano) --- */

const PIANO =
	rect(0, -3, 11, 3) + 'M2.75 -3v1.8M5.5 -3v1.8M8.25 -3v1.8M2 0L1 11.5M9 0L10 11.5';

const piano = scene(4.2, (t) => {
	const k = io(t, 0, 3.9);
	const b = t * 7;
	const p = aim(
		A({ lean: 0.36, head: [0.4 * sin(b * 1.57), 0], eye: [0.5, -0.7] }),
		{
			hl: [5.5 + (Math.floor(b) % 3) * 1.2, 15.4 + Math.max(0, sin(b * PI)) * 1.3],
			hr: [
				11.5 - (Math.floor(b + 0.5) % 3) * 1.2,
				15.4 + Math.max(0, -sin(b * PI)) * 1.3,
			],
		}
	);
	return {
		pose: mix(pose(), p, k),
		props: [
			{ d: PIANO, x: 4, y: 11.5, o: k, fill: 'white', w: 0.9 },
			...notes(t, 9, 19, k),
			star(24, 31, (1.1 + 0.5 * sin(t * 9)) * k, k),
		],
	};
}, 'suit');

/* ------------------------------------------------------------ fly a plane --- */

// Arms out, engine noises.
const plane = scene(3.3, (t) => {
	const k = io(t, 0, 3.05, 0.2);
	const u = clamp(t / 3.05);
	const ph = t * 14;
	const p = A({
		hx: 26 * sin(PI * u),
		...stride(ph, HIP + 0.6 * Math.abs(sin(ph))),
		lean: 0.4 * cos(PI * u),
		hl: [-8.7, 0.6],
		hr: [8.7, 0.6],
		eye: [cos(PI * u), 0],
	});
	return { pose: mix(pose(), p, k) };
}, 'pilot');

/* ------------------------------------------- learn swimming (the right way) --- */

const wave = (x0: number, x1: number, h: number, ph: number) => {
	let d = '';
	for (let x = x0; x <= x1; x += 1.5)
		d += `${x === x0 ? 'M' : 'L'}${x} ${n(-(h + 0.7 * sin(x * 0.9 + ph)))}`;
	return d;
};

// The water comes up and it turns out he can't.
const swim = scene(4.6, (t) => {
	const h = 15.5 * io(t, 0.2, 3.8, 0.7);
	const f = clamp((h - 8) / 6);
	const w = t * 11;
	const p = A({
		hy: HIP + (2.4 + 0.9 * sin(t * 6)) * f,
		fl: [-2 - 1.6 * sin(w) * f, -HIP + 1.2 * f],
		fr: [2 + 1.6 * sin(w) * f, -HIP + 1.2 * f],
		hl: lv([-2.6, -8.6], [-6.5, 6 + 2.5 * sin(w)], f),
		hr: lv([2.6, -8.6], [6.5, 6 - 2.5 * sin(w)], f),
		head: [0, 0.5 * f],
		eye: [0, f > 0.5 ? 0.8 : -0.9],
	});
	const top = wave(-9, 13.5, h, t * 5);
	return {
		pose: p,
		props:
			h > 0.4
				? [
						{ d: `${top}L13.5 0L-9 0Z`, fill: SKY, stroke: 'none' },
						{ d: top, stroke: BLUE },
					]
				: [],
	};
}, 'swim');

/* ---------------------------------------------------------------- skydive --- */

const CANOPY =
	'M-6.5 0Q-6.5 -7 0 -7Q6.5 -7 6.5 0Q4.3 -1.4 2.2 0Q0 -1.4 -2.2 0Q-4.3 -1.4 -6.5 0Z';

const skydive = scene(4.8, (t) => {
	const fall = (t: number) =>
		A({
			hx: 1.2 * sin(t * 7),
			hy: 12 + 0.6 * sin(t * 11),
			lean: 0.08 * sin(t * 5),
			hl: [-7.5, 3],
			hr: [7.5, 3],
			fl: [-5.5, -8.5],
			fr: [5.5, -8.5],
			eye: [0, -0.8],
		});
	const d = ease.io(ramp(t, 2.7, 1.3));
	const hang = (t: number) =>
		A({
			hx: 2.5 * sin(t * 2.6) * (1 - d),
			hy: lerp(13, HIP, d),
			lean: 0.12 * sin(t * 2.6) * (1 - d),
			hl: [-3.2, 8.4],
			hr: [3.2, 8.4],
			fl: [-1.4, -HIP],
			fr: [1.4, -HIP],
			eye: [0, -0.6],
		});
	const p = cuts(t, [
		[0, still],
		[0.15, () => A({ ...crouch(7), hl: [-4.5, -6.5], hr: [4.5, -6.5] })],
		[0.45, fall],
		[2.4, hang],
		[4.15, () => A({ ...crouch(7.5) })],
		[4.45, still],
	]);
	const props: Prop[] = [];
	if (between(t, 0.5, 2.4))
		[-9, -5, 6, 10].forEach((x, i) => {
			const ph = (t * 2.2 + i / 4) % 1;
			props.push({
				d: `M${x} ${-(8 + ph * 26)}v-4`,
				o: sin(PI * ph) * 0.5,
				w: 0.7,
			});
		});
	if (between(t, 2.4, 4.6)) {
		const j = joints(p);
		const open = ease.out(ramp(t, 2.4, 0.25));
		const gone = ramp(t, 4.1, 0.4);
		const c: V = [j.sh[0], j.sh[1] + 15 - gone * 10];
		const o = 1 - gone;
		props.push(
			{ d: line(j.hl, [c[0] - 13 * open, c[1]]), w: 0.5, o },
			{ d: line(j.hr, [c[0] + 13 * open, c[1]]), w: 0.5, o },
			{ d: CANOPY, x: c[0], y: c[1], s: 2 * open, sy: 1 - gone * 0.6, fill: ORANGE, w: 0.8, o }
		);
	}
	return { pose: p, props };
}, 'jumpsuit');

/* ------------------------------------------------------------ bungee jump --- */

// Off the line he is standing on, head first.
const bungee = scene(4.8, (t) => {
	const s = Math.max(0, t - 0.7);
	const depth = 9 + 10 * (1 - Math.exp(-1.3 * s) * cos(5 * s));
	const hang = () =>
		A({
			hx: 4 + 2 * sin(2.6 * s) * Math.exp(-0.6 * s),
			hy: -depth,
			rot: PI,
			hl: [-2.5, 8.6],
			hr: [2.5, 8.6],
			fl: [-0.5, -11],
			fr: [0.5, -11],
			eye: [0, 0.5],
		});
	const p = cuts(
		t,
		[
			[0, still],
			[
				0.12,
				() =>
					A({ ...crouch(7.5), hl: [-3, 8], hr: [3, 8], eye: [0, -1], lean: 0.2 }),
			],
			[0.5, hang],
			[
				3.9,
				() =>
					A({
						hx: 3,
						hy: 6,
						rot: PI / 2,
						hl: [-3, 6],
						hr: [3, 6],
						fl: [-1, -9],
						fr: [1, -9],
					}),
			],
			[4.2, () => A({ ...crouch(7) })],
			[4.5, still],
		],
		0.25
	);
	const j = joints(p);
	return {
		pose: p,
		props: [
			{
				d: line([4, 0], [(j.fl[0] + j.fr[0]) / 2, (j.fl[1] + j.fr[1]) / 2]),
				w: 0.8,
				stroke: ORANGE,
				o: io(t, 0.4, 4.1, 0.2),
				back: true,
			},
		],
	};
});

/* ------------------------------------------------------- host a ppt night --- */

const ppt = scene(4.6, (t) => {
	const k = io(t, 0, 4.3);
	const bars = [3, 5.5, 8.5];
	const i = Math.min(2, Math.floor(Math.max(0, t - 0.5) / 0.75));
	const p = cuts(t, [
		[0, still],
		[
			0.3,
			() =>
				aim(A({ lean: 0.1, hl: [-3.4, -5.6], eye: [0.9, 0.2] }), {
					hr: [7, 17 + i * 1.5],
				}),
		],
		[3.0, () => pose({ hl: [-6.5, 6], hr: [6, -2] })],
		[4.0, still],
	]);
	const j = joints(p);
	const at = { x: 11, y: 13.5, o: k };
	const props: Prop[] = [
		{ d: rect(0, -12, 15, 12) + 'M7.5 0v13.5M4 13.5h7', fill: 'white', w: 0.9, ...at },
	];
	bars.forEach((h, b) => {
		const g = ease.out(ramp(t, 0.5 + b * 0.75, 0.4)) * h;
		if (g > 0.05)
			props.push({
				d: rect(2.3 + b * 4, -1 - g, 2.6, g),
				fill: ORANGE,
				stroke: 'none',
				...at,
			});
	});
	if (t > 2.6)
		props.push({ d: 'M2 -6L7 -9L13.5 -11.3', w: 0.8, ...at, o: k * ramp(t, 2.6, 0.3) });
	if (between(t, 0.45, 3.0))
		props.push({ d: line(j.hr, [14.6 + i * 4, 13.5 + bars[i] + 2]), w: 0.7 });
	return { pose: mix(pose(), p, k), props };
}, 'suit');

/* ---------------------------------------------------------------- karaoke --- */

const MIC = 'M0 0L0.8 2.6' + circ(-0.3, -1.6, 1.7);

const karaoke = scene(4.2, (t) => {
	const k = io(t, 0, 3.9);
	const s = sin(t * 4.5);
	const big = ease.io(ramp(t, 2.9, 0.3));
	const p = mix(
		pose(),
		A({
			hx: 1.2 * s,
			lean: -0.1 + 0.1 * s - 0.12 * big,
			head: [0.3 * s, 0.3],
			eye: [0, 0.8],
			shut: s > 0.2 || big > 0.5 ? 1 : 0,
			fl: [-2.5 - 1.2 * s, -HIP],
			fr: [2.5 - 1.2 * s, -HIP],
			hr: [4.2, 1.6],
			hl: lv([-7.6 + 0.8 * s, 2 + 2 * cos(t * 4.5)], [-5, 7.6], big),
		}),
		k
	);
	const j = joints(p);
	return {
		pose: p,
		props: [
			{ d: MIC, x: j.hr[0], y: j.hr[1] + 1, fill: INK, w: 1.6, o: k },
			...notes(t, 6, 24, k),
		],
	};
});

/* ------------------------------------------------------------------ poker --- */

const CARD = rect(-2.2, -6.6, 4.4, 6.6);
const CHIP = rect(-2.8, -2.2, 5.6, 2.2);

const poker = scene(4.4, (t) => {
	const k = io(t, 0, 4.1);
	const eye: V =
		t < 1 ? [0.3, -0.8] : t < 1.5 ? [-1, 0] : t < 2 ? [1, 0] : t < 2.6 ? [0.3, -0.8] : [0, 0];
	const toss = io(t, 2.6, 3.0, 0.15);
	const p = mix(
		pose(),
		aim(A({ eye, gz: t > 3 ? 1 : 0, hl: lv([-4.4, -9.4], [-6.5, 5], toss) }), {
			hr: [7, 17],
		}),
		k
	);
	const j = joints(p);
	const props: Prop[] = [-0.4, 0, 0.4].map((r) => ({
		d: CARD,
		x: j.hr[0] + 0.5,
		y: j.hr[1] + 0.5,
		r,
		fill: 'white',
		w: 0.7,
		o: k,
	}));
	// All in.
	for (let i = 0; i < 3; i++) {
		const u = ramp(t, 2.65 + i * 0.12, 0.4);
		if (u <= 0) continue;
		props.push({
			d: CHIP,
			x: 17,
			y: lerp(34, 2.2 * (i + 1), ease.in(u)),
			fill: ORANGE,
			w: 1,
			o: k,
		});
	}
	return { pose: p, props };
}, 'suit');

/* ---------------------------------------------- shoot a real gun (done) --- */

// Finger guns.
// Barrel, grip and trigger guard, held at the top of the grip.
const PISTOL =
	'M-0.8 -2.6h6.6v1.7h-4.4v0.9h-0.9v-0.9h-0.5l0.4 3.1h-1.8l-0.4 -3.1Z';

const gun = scene(2.7, (t) => {
	const shot = (t0: number) => ease.out(ramp(t, t0, 0.06)) * (1 - ramp(t, t0 + 0.06, 0.2));
	const kick = Math.max(shot(0.55), shot(1.15));
	const p = cuts(t, [
		[0, still],
		[
			0.1,
			() =>
				A({
					lean: 0.05 - 0.17 * kick,
					hr: [8.8 - 1.2 * kick, 1.5 + 2.7 * kick],
					hl: [-3.5, -6],
					eye: [1, 0],
					head: [0.4, 0],
				}),
		],
		[1.75, () => A({ hr: [2.8, 3.6], hl: [-3.5, -6], head: [0.3, 0.2], eye: [0.6, -0.4] })],
		[2.35, still],
	]);
	const j = joints(p);
	// The pistol: level while he fires, tipped up to blow the smoke off.
	const up = ease.io(ramp(t, 1.75, 0.2));
	const k = io(t, 0.12, 2.4, 0.12);
	const props: Prop[] = [
		{
			d: PISTOL,
			x: j.hr[0],
			y: j.hr[1],
			r: -0.5 * kick - 1.35 * up,
			s: 1.35,
			fill: INK,
			stroke: 'none',
			o: k,
		},
	];
	if (kick > 0.3) props.push(star(j.hr[0] + 9.5, j.hr[1] + 1.6, 2.2 * kick));
	// Each bullet leaves as a short streak.
	for (const t0 of [0.55, 1.15]) {
		const u = ramp(t, t0 + 0.03, 0.22);
		if (u > 0 && u < 1)
			props.push({
				d: 'M0 0h4',
				x: j.hr[0] + 10 + 34 * u,
				y: j.hr[1] + 2.6 - 2.7 * kick,
				stroke: ORANGE,
				w: 1.4,
			});
	}
	if (up > 0.5) {
		const u = ramp(t, 1.9, 0.45);
		props.push(dot(j.hr[0] + 1 + 2 * u, j.hr[1] + 8 + 4 * u, 1.4 + u, SMOKE, 1 - u));
	}
	return { pose: p, props };
}, 'soldier');

/* --------------------------------------------------------------- marathon --- */

const marathon = scene(5.2, (t) => {
	const run = (t: number) => {
		const ph = t * 17;
		return A({
			hx: 11 * ease.io(ramp(t, 1.5, 0.8)),
			...stride(ph, HIP + 0.5 * Math.abs(sin(ph))),
			lean: 0.18,
			hl: [-2.5 + 3 * sin(ph), -5.2],
			hr: [2.5 - 3 * sin(ph), -5.2],
			eye: [0.8, 0],
		});
	};
	const p = cuts(t, [
		[0, still],
		[0.1, run],
		[
			2.35,
			(t) =>
				pose({
					hx: 11,
					hy: HIP + 2.5 * Math.abs(sin((t - 2.35) * 9)),
					hl: [-6, 6.5],
					hr: [6, 6.5],
				}),
		],
		[
			3.05,
			(t) =>
				A({
					hx: 11,
					...crouch(8.6 + 0.5 * sin(t * 12)),
					lean: 0.55,
					hl: [-2.8, -6.5],
					hr: [2.8, -6.5],
					head: [0, -0.8],
					eye: [0, -0.8],
				}),
		],
		[4.2, (t) => A({ hx: lerp(11, 0, ramp(t, 4.2, 0.75)), ...stride(t * 13) })],
		[4.95, still],
	]);
	const k = io(t, 0, 4.4);
	const props: Prop[] = [
		{ d: 'M0 0v-25h5v3.4h-5', x: 17, o: k, w: 0.9 },
		{
			d: rect(0, -25, 1.7, 1.7) + rect(1.7, -23.3, 1.7, 1.7) + rect(3.4, -25, 1.6, 1.7),
			x: 17,
			o: k,
			fill: INK,
			stroke: 'none',
		},
	];
	if (p.hx < 7)
		props.push({ d: line([8.5, 17.5], [17, 17.5]), stroke: ORANGE, w: 0.9, o: k });
	else {
		const q = ramp(t, 2.1, 0.5);
		props.push(
			{ d: line([17, 17.5], [16.4, 17.5 - 7 * q]), stroke: ORANGE, w: 0.9, o: k },
			{
				d: line([p.hx, 18.5], [p.hx - 5, 18.5 - 3 * q]),
				stroke: ORANGE,
				w: 0.9,
				o: 1 - ramp(t, 2.4, 0.5),
			}
		);
	}
	if (t < 1.5)
		[0, 1].forEach((i) => {
			const ph = (t * 2.4 + i / 2) % 1;
			props.push(dot(-3 - ph * 6, 26 + 3 * ph - 8 * ph * ph, 0.6, GREY, sin(PI * ph)));
		});
	return { pose: p, props };
}, 'runner');

/* ------------------------------------------------------------------ salsa --- */

const salsa = scene(4.2, (t) => {
	const k = io(t, 0, 3.9);
	const b = t * 5.2;
	const sx = 2.2 * sin(b);
	const dance = () =>
		A({
			hx: sx,
			hy: HIP - 0.4 - 0.3 * cos(2 * b),
			lean: -0.12 * sin(b),
			head: [-0.4 * sin(b), 0],
			fl: [-2.6 - sx, -HIP + 0.4 + Math.max(0, -sin(b)) * 1.3],
			fr: [2.6 - sx, -HIP + 0.4 + Math.max(0, sin(b)) * 1.3],
			hl: [-5.5, 2 + 2 * sin(b)],
			hr: [4 + 1.5 * cos(b), -3 + 1.5 * sin(b * 2)],
		});
	const p = mix(
		pose(),
		cuts(t, [
			[0, dance],
			[
				2.0,
				(t) => A({ hx: sx, hl: [-2, 8.8], hr: [2, 8.8], lean: 0.2 * sin(t * 20) }),
			],
			[2.5, dance],
			[
				3.2,
				() =>
					pose({
						lean: -0.35,
						hl: [-4, 8],
						hr: [8, -1],
						fr: [6, -HIP + 0.5],
						head: [-0.3, 0],
					}),
			],
		]),
		k
	);
	return {
		pose: p,
		props: [dot(joints(p).hl[0], joints(p).hl[1] + 2.4, 1.8, ORANGE, k)],
	};
}, 'dancer');

/* ---------------------------------------------------------------- ironman --- */

// Swim, bike, run, floor.
const ironman = scene(5.8, (t) => {
	const p = cuts(t, [
		[0, still],
		[
			0.2,
			(t) => {
				const w = t * 9;
				return A({
					lean: 0.9,
					hl: [7.5 * cos(w), 7.5 * sin(w)],
					hr: [-7.5 * cos(w), -7.5 * sin(w)],
					fl: [-2 - sin(w), -HIP],
					fr: [2 + sin(w), -HIP],
					eye: [1, 0],
				});
			},
		],
		[
			1.35,
			(t) => {
				const w = t * 13;
				return aim(A({ hy: 8.4, lean: 0.7, eye: [1, 0] }), {
					hl: [7, 11.5],
					hr: [7.8, 11.5],
					fl: [0.5 + 2.4 * cos(w), 3.4 + 2.4 * sin(w)],
					fr: [0.5 - 2.4 * cos(w), 3.4 - 2.4 * sin(w)],
				});
			},
		],
		[
			2.5,
			(t) => {
				const ph = t * lerp(16, 8, ramp(t, 2.5, 1));
				return A({
					...stride(ph),
					lean: 0.2 + 0.25 * ramp(t, 2.5, 1),
					head: [0, -0.6 * ramp(t, 2.5, 1)],
					hl: [-2.5 + 3 * sin(ph), -5.5],
					hr: [2.5 - 3 * sin(ph), -5.5],
				});
			},
		],
		[
			3.6,
			(t) =>
				A({
					hx: 3,
					hy: 1.9,
					lean: PI / 2,
					fl: [-10.6, -0.6],
					fr: [-11, 0.6],
					hr: [0.4, 9.6],
					hl: t > 4.5 && t < 5.1 ? [-7, 0.5] : [-0.4, 9.4],
					head: [-3.8, 0],
					shut: 1,
				}),
		],
		[5.15, () => A({ hx: 2, ...crouch(6.5), lean: 0.3 })],
		[5.5, still],
	]);
	return { pose: p };
}, 'tri');

/* -------------------------------------------------------------------- rpg --- */

const TUBE = 'M-8 0h17';

const rpg = scene(3.8, (t) => {
	const s = t - 1;
	const p = cuts(
		t,
		[
			[0, still],
			[
				0.15,
				() =>
					aim(A({ lean: -0.05, head: [0.7, -0.2], eye: [1, 0] }), {
						hl: [5, 19.4],
						hr: [9.5, 19.6],
					}),
			],
			[
				1.0,
				() =>
					A({
						hx: -1.5,
						hy: 6,
						lean: -0.5,
						fl: [5, -5.5],
						fr: [6.5, -5.2],
						hl: [-5, 3],
						hr: [6, 4],
						shut: 1,
					}),
			],
			[1.2, () => A({ hx: -3, ...SIT_R, eye: [0, 0.2] })],
			[2.8, () => A({ hx: -1, ...crouch(6.5), lean: 0.2 })],
			[3.2, still],
		],
		0.15
	);
	const props: Prop[] = [];
	if (between(t, 0.15, 1))
		props.push({ d: TUBE, x: 7, y: 21, w: 3.2, o: ramp(t, 0.15, 0.2), back: true });
	if (s > 0) {
		if (s < 0.6)
			props.push({
				d: TUBE,
				x: 7 - 10 * s,
				y: 21 + 14 * s - 50 * s * s,
				r: -6 * s,
				w: 3.2,
				o: 1 - s / 0.6,
			});
		const x = 18 + 50 * s + 160 * s * s;
		const o = 1 - clamp((x - 60) / 30);
		if (o > 0)
			props.push(
				{ d: line([x - 6 - 30 * s, 21], [x - 4, 21]), stroke: SMOKE, w: 2, o },
				{ d: 'M-3 -0.9h4l2 0.9l-2 0.9h-4Z', x, y: 21, s: 1.8, fill: ORANGE, stroke: 'none', o }
			);
		if (s < 0.8)
			[0, 1, 2].forEach((i) =>
				props.push(
					dot(17 + i * 2.2, 21 + i * 1.2 + 4 * s, 1.5 + 6 * s, SMOKE, 1 - s / 0.8)
				)
			);
	}
	return { pose: p, props };
}, 'soldier');

/* --------------------------------------- bicycle from france to morocco --- */

const BICYCLE =
	circ(0, -3, 3) +
	circ(11, -3, 3) +
	'M0 -3L4 -8H9L11 -3M4 -8L5.5 -3L9 -8M5.5 -3H0M9 -8L8.6 -10.6h1.9M2.9 -9h2.8';

const sign = (text: string, x: number, o: number): Prop[] => [
	{ d: 'M0 0v-14' + rect(-6, -22, 12, 8), x, o, fill: 'white', w: 0.7 },
	txt(text, x, 16, o, 5.2),
];

const bicycle = scene(4.6, (t) => {
	const k = io(t, 0, 4.3);
	const w = t * 9;
	const p = mix(
		pose(),
		aim(A({ hx: -1.2, hy: 13.4, lean: 0.5, eye: [0.8, 0] }), {
			hl: [5.4, 14.8],
			hr: [6.2, 14.8],
			fl: [0.2 + 2.6 * cos(w), 4.2 + 2.6 * sin(w)],
			fr: [0.2 - 2.6 * cos(w), 4.2 - 2.6 * sin(w)],
		}),
		k
	);
	const props: Prop[] = [{ d: BICYCLE, x: -7.5, s: 1.4, o: k, w: 1 }];
	[0, 15.4].forEach((cx) =>
		props.push({
			d: 'M-4 0h8M0 -4v8',
			x: -7.5 + cx,
			y: 4.2,
			r: -w,
			w: 0.4,
			o: k * 0.7,
		})
	);
	// The road goes by, and so do three countries.
	['FR', 'ES', 'MA'].forEach((c, i) => {
		const u = ramp(t, 0.4 + i * 1.15, 1.3);
		if (u > 0 && u < 1) props.push(...sign(c, lerp(46, 24, u), sin(PI * u) * k));
	});
	for (let i = 0; i < 3; i++) {
		const u = (t * 1.3 + i / 3) % 1;
		props.push({
			d: 'M0 0h3',
			x: lerp(46, 14, u),
			y: 0.2,
			w: 0.6,
			o: sin(PI * u) * 0.5 * k,
		});
	}
	return { pose: p, props };
}, 'cycling');

/* ------------------------------------------- coffee with 100 strangers --- */

const CUP = 'M-2 -4h4l-0.5 4h-3ZM2 -3.2q1.7 0.3 0.3 2.1';
const STEAM = 'M-0.7 -5q1 -1 0 -2q-1 -1 0 -2M0.9 -5.4q1 -1 0 -2';

// Drinks one, then holds it out: yours.
const coffee = scene(4.2, (t) => {
	const k = io(t, 0, 3.9);
	const hold =
		(to: V, o: Partial<Pose> = {}) =>
		() =>
			aim(pose(o), { hr: to });
	const p = cuts(
		t,
		[
			[0, still],
			[0.15, hold([5, 17])],
			[0.6, hold([7.5, 22])],
			[1.3, hold([2.7, 23], { head: [-0.3, 0.3], shut: 1, gz: 0, lean: -0.08 })],
			[2.3, hold([5, 16.5])],
			[2.9, hold([8.4, 19.5], { lean: 0.1 })],
			[3.8, still],
		],
		0.25
	);
	const j = joints(p);
	const at = { x: j.hr[0] + 1.5, y: j.hr[1] - 2.5 };
	return {
		pose: p,
		props: [
			{ d: CUP, fill: 'white', w: 0.8, s: 1.7, o: k, ...at },
			{ d: STEAM, w: 0.5, s: 1.7, o: k * (0.45 + 0.3 * sin(t * 5)), ...at, y: at.y + 0.4 * sin(t * 3) },
		],
	};
});

/* -------------------------------------------------------------------- ski --- */

const ski = scene(4.4, (t) => {
	const k = io(t, 0, 4.1);
	const sw = sin(t * 4.2) * (1 - ramp(t, 3.2, 0.3));
	const stop = ramp(t, 3.2, 0.25);
	const p = mix(
		pose(),
		A({
			hx: 4 * sw,
			hy: lerp(8, 9.5, stop),
			lean: 0.32 * sw,
			fl: [-1.4 - 6.5 * sw, -lerp(8, 9.5, stop)],
			fr: [1.4 - 6.5 * sw, -lerp(8, 9.5, stop)],
			hl: [-5, -3.5],
			hr: [5, -3.5],
			eye: [sw, -0.3],
		}),
		k
	);
	const j = joints(p);
	const props: Prop[] = [
		{ d: line([j.fl[0] - 4, 0.3], [j.fl[0] + 4.5, 0.3]), w: 1, o: k },
		{ d: line([j.fr[0] - 4, 0.3], [j.fr[0] + 4.5, 0.3]), w: 1, o: k },
		{ d: line(j.hl, [j.hl[0] - 2.5, 0.5]), w: 0.6, o: k },
		{ d: line(j.hr, [j.hr[0] + 2.5, 0.5]), w: 0.6, o: k },
	];
	for (let i = 0; i < 5; i++) {
		const u = (t * 0.9 + i / 5) % 1;
		props.push(dot(-6 + i * 6 - 4 * u, 30 - 30 * u, 0.5, GREY, sin(PI * u) * k * 0.8));
	}
	if (t > 3.2)
		for (let i = 0; i < 6; i++) {
			const s = t - 3.2;
			props.push(
				dot(6 + (10 + i * 5) * s, 1 + (10 + i * 6) * s - 60 * s * s, 0.7, GREY, 1 - s / 0.7)
			);
		}
	return { pose: p, props };
}, 'ski');

/* ------------------------------------------------ best picture winners --- */

const BUCKET = 'M-2.7 -5h5.4l-0.9 5h-3.6Z';

const movie = scene(4.8, (t) => {
	const k = io(t, 0, 4.4, 0.35);
	const reach = (sin(t * 8) + 1) / 2;
	const gasp = io(t, 2.6, 3.2, 0.12);
	const p = mix(
		pose(),
		aim(A({ ...SIT, ...swing(t), eye: [0.2, 0.75], head: [0, 0.3 * gasp] }), {
			hr: lv(lv([2.4, 15.6], [1.3, 18.8], reach), [4.6, 20.8], gasp),
			hl: lv([-3.4, 10.6], [-4.6, 20.8], gasp),
		}),
		k
	);
	const j = joints(p);
	const props: Prop[] = [
		bench(0, k),
		...[-2.4, 0, 2.4].map((x) => dot(x, 17.2 + (x ? 0 : 1.2), 1.7, YELLOW, k)),
		{ d: BUCKET, x: 0, y: 8.8, s: 1.7, fill: 'white', w: 0.8, o: k },
		{ d: 'M-1 -5l0.3 5M1 -5l-0.3 5', x: 0, y: 8.8, s: 1.7, stroke: ORANGE, w: 0.9, o: k },
	];
	if (reach > 0.5 && gasp < 0.1 && k > 0.9)
		props.push(dot(j.hr[0], j.hr[1] + 1.4, 1.3, YELLOW));
	return { pose: p, props };
});

/* ------------------------------------------------------------ skinny dip --- */

const SHORTS = 'M-2.4 -1.6h4.8l0.5 3.4h-2.2l-0.7 -1.8l-0.7 1.8h-2.2Z';

const skinny = scene(3.9, (t) => {
	const s = t - 1.05;
	const shy = (t: number) =>
		aim(
			A({
				hy: 10.3,
				lean: 0.12,
				fl: [-1.2, -10.3],
				fr: [1.2, -10.3],
				eye: [sin(t * 9) > 0 ? 0.9 : -0.9, 0],
				head: [0, -0.4],
			}),
			{ hl: [0.8, 10.4], hr: [-0.8, 10] }
		);
	const p = cuts(t, [
		[0, still],
		[0.1, () => A({ eye: [-1, 0], head: [-0.5, 0] })],
		[0.55, () => A({ eye: [1, 0], head: [0.5, 0] })],
		[1.0, () => A({ hr: [6.5, 6], lean: 0.1 })],
		[1.3, shy],
		[3.2, still],
	]);
	const j = joints(p);
	const props: Prop[] = [];
	if (s > 0 && s < 1.4)
		props.push({
			d: SHORTS,
			s: 1.7,
			x: 4 + 16 * s,
			y: Math.max(1.8, 22 + 18 * s - 55 * s * s),
			r: s * 9,
			fill: ORANGE,
			w: 0.6,
			o: 1 - ramp(s, 1, 0.4),
		});
	const o = io(t, 1.45, 3.2, 0.15);
	if (o > 0)
		props.push(
			{ d: rect(-4.2, -2, 8.4, 4), x: j.hip[0], y: j.hip[1], fill: '#111', stroke: 'none', o },
			dot(j.head[0] - 3, j.head[1] - 1.5, 1, ORANGE, o),
			dot(j.head[0] + 3, j.head[1] - 1.5, 1, ORANGE, o)
		);
	return { pose: p, props, outfit: between(t, 1.05, 3.2) ? 'bare' : undefined };
});

/* -------------------------------------------------------------- scuba dive --- */

const MASK = rect(-4.5, -1.6, 9, 4) + 'M4.5 0h2v-7.5';
const FISH = 'M-3 0Q0 -2.4 3 0Q0 2.4 -3 0ZM3 0l2 -1.6v3.2Z';
const FLIPPER = 'M0 0l-4.2 -1.5v3Z';

const scuba = scene(5, (t) => {
	const k = io(t, 0, 4.6, 0.4);
	const fx = lerp(40, 9, ramp(t, 1.2, 2.6));
	const p = mix(
		pose(),
		aim(
			A({
				hx: 5,
				hy: 13 + 0.8 * sin(t * 2),
				rot: PI / 2,
				fl: [-1.2 * sin(t * 9), -10.8],
				fr: [1.2 * sin(t * 9), -10.8],
				hr: [0.5, 8.8],
				eye: [0, -0.8],
			}),
			between(t, 1.6, 3.6) ? { hl: [lerp(fx, 12, 0.5), 7] } : {}
		),
		k
	);
	const j = joints(p);
	const props: Prop[] = [
		wear(p, MASK, { w: 0.8, o: k }),
		{ d: FLIPPER, x: j.fl[0], y: j.fl[1], r: j.angle - PI / 2, s: 1.6, fill: ORANGE, w: 0.5, o: k },
		{ d: FLIPPER, x: j.fr[0], y: j.fr[1], r: j.angle - PI / 2, s: 1.6, fill: ORANGE, w: 0.5, o: k },
		{ d: FISH, x: fx, y: 3.5 + 0.6 * sin(t * 7), s: 1.8, fill: ORANGE, w: 0.5, o: io(t, 1.2, 3.8, 0.3) },
	];
	for (let i = 0; i < 3; i++) {
		const u = (t * 0.8 + i / 3) % 1;
		props.push({
			d: circ(0, 0, 1 + 1.4 * u),
			x: j.head[0] + 2 + sin(u * 9 + i),
			y: j.head[1] + 7 + u * 13,
			stroke: BLUE,
			o: sin(PI * u) * k,
		});
	}
	return { pose: p, props };
}, 'wetsuit');

/* --------------------------------------------------------- read 100 books --- */

const BOOK = 'M0 -0.5L-4.5 -1.5v-4.5L0 -5ZM0 -0.5L4.5 -1.5v-4.5L0 -5Z';

// Three down, ninety-seven to go. He doesn't make it through this one.
const read = scene(5.4, (t) => {
	const k = io(t, 0, 5, 0.35);
	const doze = ease.io(ramp(t, 2.3, 0.7));
	const jolt = io(t, 4.5, 4.75, 0.08);
	const flip = io(t, 1.3, 1.55, 0.1);
	const book: V = [0, lerp(11.8, 18.6, doze)];
	const p = mix(
		pose(),
		aim(
			A({
				...SIT,
				...swing(t * (1 - doze)),
				hy: 7.6 + 1.5 * jolt,
				eye: [0.6 * sin(t * 5), -0.85],
				head: [0, -1.1 * doze],
				shut: doze > 0.4 && jolt < 0.3 ? 1 : 0,
			}),
			{
				hl: lv([-5.5, 12.6], [-6.4, 8], doze),
				hr: lv(lv([5.5, 12.6], [0.5, 16], flip), [6.4, 8], doze),
			}
		),
		k
	);
	const props: Prop[] = [
		bench(0, k),
		{ d: BOOK, x: book[0], y: book[1], s: 1.5, sy: lerp(1, 0.75, doze), fill: 'white', w: 0.8, o: k },
	];
	if (doze > 0.9 && t < 4.5)
		for (let i = 0; i < 2; i++) {
			const u = (t / 2.2 + i / 2) % 1;
			props.push({ ...txt('z', 7 + 5 * u, 24 + 9 * u, sin(PI * u), 5), s: 0.7 + 0.5 * u });
		}
	return { pose: p, props };
});

/* ----------------------------------------------- travel with a stranger --- */

const travel = scene(5.4, (t) => {
	const wave = (side: 1 | -1) => (t: number) =>
		pose({
			gz: 0,
			eye: [side, 0],
			[side > 0 ? 'hr' : 'hl']: [side * (5.6 + 1.7 * sin(t * 15)), 6.4],
		});
	const me = cuts(t, [
		[0, still],
		[0.1, () => A({ hr: [8.2, 2], hl: [-3.4, -5.6], eye: [1, 0] })],
		[1.9, wave(1)],
		[2.45, () => aim(A({ eye: [1, 0.3] }), { hr: [7.4, 24] })],
		[3.0, (t) => A({ hx: lerp(0, 10, ramp(t, 3, 0.7)), ...stride(t * 13), eye: [1, 0] })],
		[3.7, (t) => ({ ...wave(1)(t), hx: 10 })],
		[4.5, (t) => pose({ hx: lerp(10, 0, ramp(t, 4.5, 0.7)), ...stride(t * 13) })],
		[5.2, still],
	]);
	const sx =
		t < 1.9
			? lerp(46, 15, ease.out(ramp(t, 0.4, 1.5)))
			: t < 3
				? 15
				: t < 3.7
					? lerp(15, 25, (t - 3) / 0.7)
					: lerp(25, 50, ramp(t, 3.7, 0.9));
	const them = cuts(t, [
		[0, (t) => A({ ...stride(t * 13), eye: [-1, 0] })],
		[1.9, wave(-1)],
		[2.45, () => aim(A({ eye: [-1, 0.3] }), { hl: [-7.5, 24] })],
		[3.0, (t) => A({ ...stride(t * 13), eye: [1, 0] })],
	]);
	const o = ramp(t, 0.4, 0.4) * (1 - ramp(t, 4.1, 0.5));
	return {
		pose: me,
		props: [
			...person(them, sx, o),
			...(between(t, 2.6, 2.9) ? [star(7.5, 24.6, 1)] : []),
		],
	};
});

/* ----------------------------------------------------------- improv class --- */

// Trapped in a box.
const improv = scene(4.5, (t) => {
	const pat = 0.5 * Math.abs(sin(t * 12));
	const p = cuts(t, [
		[0, still],
		[0.25, () => aim(A({ eye: [-1, 0] }), { hl: [-8 + pat, 22], hr: [-8 + pat, 16] })],
		[1.05, () => aim(A({ eye: [1, 0] }), { hl: [9 - pat, 16], hr: [9 - pat, 22] })],
		[1.8, () => aim(A({ eye: [0, 1], ...crouch(9) }), { hl: [-6.5, 28.8 - pat], hr: [6.5, 28.8 - pat] })],
		[
			2.5,
			(t) =>
				aim(A({ eye: [sin(t * 10) > 0 ? 1 : -1, 0], ...crouch(10.2) }), {
					hl: [-8, 19],
					hr: [9, 19],
				}),
		],
		[3.3, () => A({ lean: 1.05, hl: [-7, -2], hr: [7, -2], eye: [0, -0.5] })],
		[3.95, still],
	]);
	const touch = between(t, 0.35, 3.3) ? 0.25 + 0.3 * pat : 0;
	return {
		pose: p,
		props: [
			{
				d: rect(-8.8, -30.4, 18.6, 30.4),
				w: 0.5,
				o: touch * io(t, 0.3, 3.4, 0.2),
				back: true,
			},
		],
	};
}, 'mime');

/* ---------------------------------------------------- 2000 elo in lichess --- */

const PAWN = circ(0, -6.2, 1.5) + 'M-1 -4.8L-2 -1h4L1 -4.8ZM-2.6 -1h5.2v1h-5.2Z';
const QUEEN =
	'M-2.6 0h5.2v-1h-5.2ZM-2 -1L-2.8 -6.5L-1.2 -4L0 -7.5L1.2 -4L2.8 -6.5L2 -1Z';

// Pushes a pawn. It was not the move.
const chess = scene(4.8, (t) => {
	const k = io(t, 0, 4.4);
	const push = ease.io(ramp(t, 1.4, 0.3));
	const px = lerp(16, 22, push);
	const s = t - 2.5;
	const qx = lerp(48, 22, ease.in(ramp(t, 2.2, 0.3)));
	const p = cuts(t, [
		[0, still],
		[
			0.3,
			() =>
				aim(A({ eye: [0.8, -0.7], head: [0.3, 0], lean: 0.06 }), {
					hr: [1.6, 22.6],
					hl: [2.2, 16],
				}),
		],
		[
			1.2,
			() =>
				aim(A({ hx: 5, ...crouch(9), lean: 0.7, eye: [0.8, -0.6] }), {
					hr: [px - 1, 12],
				}),
		],
		[1.8, () => pose({ hl: [-3.6, -5.6], hr: [3.6, -5.6] })],
		[2.5, () => A({ eye: [1, -0.5], hl: [-6, 3], hr: [6, 3] })],
		[
			2.9,
			() =>
				aim(A({ lean: 0.1, head: [0, -0.8], shut: 1 }), { hr: [0.9, 24.4] }),
		],
		[3.9, still],
	]);
	const props: Prop[] = [];
	for (let i = 0; i < 6; i++)
		props.push({
			d: rect(8 + i * 6, -1.6, 6, 1.6),
			fill: i % 2 ? 'white' : INK,
			w: 0.3,
			o: k,
		});
	if (s < 0) props.push({ d: PAWN, x: px, y: 1.6, s: 1.6, fill: 'white', w: 0.7, o: k });
	else if (s < 0.9)
		props.push({
			d: PAWN,
			s: 1.6,
			x: 22 + 18 * s,
			y: Math.max(1.6, 1.6 + 26 * s - 60 * s * s),
			r: s * 10,
			fill: 'white',
			w: 0.7,
			o: 1 - ramp(s, 0.6, 0.3),
		});
	if (t > 2.2) props.push({ d: QUEEN, x: qx, y: 1.6, s: 1.7, fill: INK, w: 0.5, o: k });
	if (s > 0.1) props.push(txt('??', 23, 19, k * ramp(s, 0.1, 0.15), 7, ORANGE));
	return { pose: p, props };
});

/* ----------------------------------------------------- immortal in valorant --- */

const DESK = 'M0 -9h17M1.5 -9v9M15.5 -9v9';
const HEADBAND = 'M-5.8 1Q-6 -7.4 0 -7.4Q6 -7.4 5.8 1';
const EARCUPS = rect(-6.9, -0.4, 2, 3.6) + rect(4.9, -0.4, 2, 3.6);

const valorant = scene(4.6, (t) => {
	const k = io(t, 0, 4.2);
	const flick = Math.floor(t * 4) % 3;
	const p = mix(
		pose(),
		cuts(t, [
			[
				0,
				(t) =>
					aim(A({ lean: 0.45, hy: HIP + 0.15 * sin(t * 40), eye: [1, -0.2] }), {
						hl: [9 + 0.5 * sin(t * 30), 9.9],
						hr: [13 + flick * 1.3, 9.9],
					}),
			],
			[
				2.7,
				(t) =>
					A({
						lean: -0.1,
						hl: [-5 + 0.6 * sin(t * 45), 7],
						hr: [5 + 0.6 * sin(t * 45 + 1), 7],
						head: [0, 0.3],
						shut: 1,
					}),
			],
			[
				3.4,
				() =>
					aim(A({ hy: 9, fl: [-2, -9], fr: [2, -9], lean: 1.25, shut: 1 }), {
						hl: [9, 9.6],
						hr: [19, 9.6],
					}),
			],
		]),
		k
	);
	const shot = between(t % 0.7, 0.5, 0.62) && t < 2.6;
	return {
		pose: p,
		props: [
			{ d: DESK, x: 8, o: k, w: 0.9, back: true },
			{
				d: rect(-5.5, -19.5, 11, 8) + 'M0 -11.5v2.5M-2 -9h4',
				x: 19.5,
				o: k,
				w: 0.9,
				fill: t > 2.6 ? '#111' : shot ? PEACH : 'white',
				back: true,
			},
			wear(p, HEADBAND, { w: 1.4, o: k }),
			wear(p, EARCUPS, { fill: INK, o: k }),
		],
	};
}, 'hoodie');

/* ----------------------------------------------------------- learn spanish --- */

const bubble = (text: string, x: number, y: number, o: number): Prop[] => {
	const w = text.length * 2.8 + 4;
	return [
		{
			d: `M1.5 -9h${n(w - 3)}a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1 -1.5 1.5h${n(-(w - 6))}l-2.5 2.5v-2.5h-0.5a1.5 1.5 0 0 1 -1.5 -1.5v-4a1.5 1.5 0 0 1 1.5 -1.5Z`,
			x,
			y,
			o,
			fill: 'white',
			w: 0.7,
		},
		txt(text, x + w / 2, y + 3.9, o, 4.6),
	];
};

const spanish = scene(4.8, (t) => {
	const p = cuts(t, [
		[0, still],
		[0.15, (t) => pose({ hr: [5.6 + 1.7 * sin(t * 15), 6.4] })],
		[1.5, () => pose({ hl: [-5, -3], hr: [5, -3] })],
		[
			3.0,
			(t) =>
				pose({
					hl: [-3, 8.5],
					hr: [5.5, -2],
					lean: -0.1,
					fl: [-2, -HIP + Math.max(0, sin(t * 24)) * 1.2],
					fr: [2, -HIP + Math.max(0, -sin(t * 24)) * 1.2],
				}),
		],
		[4.2, still],
	]);
	const line = t < 1.5 ? '¡hola!' : t < 3 ? 'me llamo younes' : '¡olé!';
	const o = Math.max(io(t, 0.2, 1.45, 0.12), io(t, 1.55, 2.95, 0.12), io(t, 3.05, 4.2, 0.12));
	return { pose: p, props: bubble(line, 7, 27, o) };
});

/* ----------------------------------------------------- top 1000 monkeytype --- */

const type = scene(4.6, (t) => {
	const k = io(t, 0, 4.2);
	const hot = ramp(t, 2.9, 0.2);
	const wpm = Math.round(40 + 200 * ease.io(ramp(t, 0.4, 2.4)));
	const p = mix(
		pose(),
		cuts(t, [
			[
				0,
				(t) =>
					aim(A({ lean: 0.42, eye: [0.7, -0.7] }), {
						hl: [10 + 1.5 * sin(t * 47), 10.6 + 0.9 * Math.abs(sin(t * 61))],
						hr: [14 + 1.5 * sin(t * 53 + 1), 10.6 + 0.9 * Math.abs(sin(t * 67))],
					}),
			],
			[
				2.9,
				(t) =>
					A({
						hl: [-5 + sin(t * 40), -4 + cos(t * 40)],
						hr: [5 + sin(t * 40 + 2), -4 + cos(t * 40 + 2)],
						eye: [0.7, -0.6],
					}),
			],
			[3.7, () => A({ hr: [2.8, 3.6], head: [0.3, 0.2], eye: [0.6, -0.4] })],
		]),
		k
	);
	const props: Prop[] = [
		{ d: DESK, x: 8, o: k, w: 0.9, back: true },
		{ d: rect(-5.5, -11, 11, 2), x: 16.5, o: k, w: 0.7, fill: 'white' },
		txt(`${wpm} wpm`, 24, 27, k, 5.5, ORANGE),
	];
	if (hot > 0)
		[0, 1, 2].forEach((i) => {
			const u = ((t - 2.9) * 0.9 + i / 3) % 1;
			props.push(dot(13 + i * 3 + sin(u * 6), 12 + u * 9, 0.8 + 1.6 * u, SMOKE, sin(PI * u) * 0.8 * k));
		});
	return { pose: p, props };
}, 'hoodie');

/* ------------------------------------------------- challenging projects --- */

const LAPTOP = rect(-5, -1, 10, 1.8) + 'M5 -0.6l2 -7.5';
const BUG =
	circ(0, -1.2, 1.2) +
	'M-1.2 -1.4l-1.3 -0.8M-1.2 -0.8l-1.4 0.5M1.2 -1.4l1.3 -0.8M1.2 -0.8l1.4 0.5';

// Writes some code, which produces a bug, which he deals with.
const code = scene(4.8, (t) => {
	const lap = io(t, 0, 2.9);
	const bx = lerp(30, 9, ramp(t, 1.8, 1.25));
	const s = t - 3.25;
	const hop = ramp(t, 3.05, 0.2);
	const p = cuts(t, [
		[0, still],
		[
			0.2,
			(t) =>
				aim(A({ eye: t > 2.4 ? [1, -0.8] : [0.5, -0.7], lean: 0.05 }), {
					hl: [4, 13.6],
					hr: [8 + sin(t * 40), 15.6 + 0.4 * sin(t * 53)],
				}),
		],
		[
			2.95,
			() =>
				A({
					hx: 8 * hop,
					hy: 9 + 9 * 4 * hop * (1 - hop),
					fl: [-2.4, -7],
					fr: [2.4, -7],
					hl: [-5, 5],
					hr: [5, 5],
					eye: [0, -1],
				}),
		],
		[3.25, () => A({ hx: 8, ...crouch(8), eye: [0, -1] })],
		[
			3.5,
			(t) =>
				aim(A({ hx: 8 }), {
					hl: [7 + sin(t * 30), 15 + cos(t * 30)],
					hr: [9 - sin(t * 30), 15 - cos(t * 30)],
				}),
		],
		[4.05, (t) => pose({ hx: lerp(8, 0, ramp(t, 4.05, 0.5)), ...stride(t * 14) })],
		[4.6, still],
	]);
	const props: Prop[] = [{ d: LAPTOP, x: 8, y: 14, w: 1.6, fill: GREY, o: lap }];
	['{ }', '</>', ';'].forEach((c, i) => {
		const u = (t * 0.6 + i / 3) % 1;
		props.push(txt(c, 12 + i * 5 + sin(u * 6), 20 + u * 14, sin(PI * u) * lap, 5));
	});
	if (between(t, 1.8, 3.25))
		props.push({ d: BUG, x: bx + 0.3 * sin(t * 40), s: 1.7, fill: ORANGE, w: 0.5 });
	if (s >= 0 && s < 1)
		props.push(
			{ d: BUG, x: 9, sy: 0.3, s: 2.2, fill: ORANGE, w: 0.5, o: 1 - ramp(s, 0.6, 0.4) },
			star(9, 3, 2.2 * (1 - ramp(s, 0, 0.25)))
		);
	return { pose: p, props };
}, 'hoodie');

/* --------------------------------------------------- build my dream computer --- */

const pc = scene(4.8, (t) => {
	const k = io(t, 0, 4.4);
	const on = ramp(t, 2.4, 0.15);
	const carry = ease.io(ramp(t, 1.4, 0.45));
	const gpu: V = lv([3, 33], [18, 6], carry);
	const p = mix(
		pose(),
		cuts(t, [
			[0, still],
			[0.3, () => A({ hx: 3, hl: [-3, 10], hr: [3, 10], eye: [0.5, 0.6] })],
			[
				1.4,
				() =>
					aim(A({ hx: 8.5, ...crouch(8), lean: 0.6, eye: [0.8, -0.6] }), {
						hl: [gpu[0] - 2, gpu[1]],
						hr: [gpu[0] + 1.5, gpu[1]],
					}),
			],
			[1.95, () => aim(A({ hx: 9, lean: 0.5, eye: [1, -0.4] }), { hr: [20.5, 13.4] })],
			[2.5, () => pose({ ...TADA, eye: [1, 0] })],
			[3.4, () => pose({ hl: [-3.6, -5.6], hr: [3.6, -5.6] })],
		]),
		k
	);
	const props: Prop[] = [
		{
			d: rect(0, -15, 8, 15) + circ(6.5, -13.5, 0.5) + rect(1, -12, 4.6, 9),
			x: 14,
			fill: 'white',
			w: 0.8,
			o: k,
		},
		{
			d: rect(1.4, -11.6, 3.8, 8.2),
			x: 14,
			fill: ORANGE,
			stroke: 'none',
			o: k * on * (0.45 + 0.3 * sin(t * 9)),
		},
		{ d: 'M-1.8 0h3.6M0 -1.8v3.6' + circ(0, 0, 1.8), x: 17.3, y: 8.5, r: t * 14 * on, w: 0.4, o: k * on },
	];
	if (between(t, 0.3, 1.9))
		props.push({
			d: rect(-3.5, -1.6, 7, 3.2),
			x: gpu[0],
			y: gpu[1],
			fill: ORANGE,
			w: 0.6,
			o: ramp(t, 0.3, 0.2) * (1 - ramp(t, 1.75, 0.15)),
		});
	return { pose: p, props };
}, 'hoodie');

/* ----------------------------------------------------------- rubik's cube --- */

// His record is 1:54. The clock runs to exactly that.
const TILES = ['#ffffff', YELLOW, RED, ORANGE, BLUE, GREEN];

const cube = scene(4.8, (t) => {
	const k = io(t, 0, 4.4);
	const u = ramp(t, 0.3, 3);
	const solving = u < 1;
	const secs = Math.floor(114 * u);
	const step = solving ? Math.floor(t * 9) : 27;
	const tw = solving ? sin(t * 18) * 0.8 : 0;
	const p = mix(
		pose(),
		solving
			? aim(A({ eye: [0, -0.9], head: [0, -0.3] }), {
					hl: [-6.5, 15.5 + tw],
					hr: [6.5, 15.5 - tw],
				})
			: aim(A({ head: [0, -0.9], lean: 0.08, eye: [0, -1] }), { hr: [5.5, 13] }),
		k
	);
	const j = joints(p);
	const c: V = solving ? [0, 15.5] : [j.hr[0] + 2, j.hr[1] - 2];
	const r = solving ? tw * 0.35 : 0.2;
	// Nine tiles a face, in the six real colours, reshuffled with every twist.
	const S = 2;
	const props: Prop[] = [
		{ d: rect(-3, -3, 6, 6), x: c[0], y: c[1], r, s: S, fill: INK, w: 1.2, o: k },
	];
	for (let i = 0; i < 9; i++)
		props.push({
			d: rect(-2.85 + (i % 3) * 2, -2.85 + Math.floor(i / 3) * 2, 1.7, 1.7),
			x: c[0],
			y: c[1],
			r,
			s: S,
			fill: TILES[(i * 5 + step * (i + 2) + ((i * i) % 4)) % 6],
			stroke: 'none',
			o: k,
		});
	props.push(
		txt(
			`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`,
			0,
			34,
			k,
			5.5,
			solving ? INK : ORANGE
		)
	);
	return { pose: p, props };
});

/* ------------------------------------------- new year's eve in times square --- */

const HAT = 'M-3 -5.4L0 -11.5L3 -5.4Z';

const nye = scene(5.2, (t) => {
	const k = io(t, 0, 4.8);
	const s = t - 3.2;
	const count = t < 0.5 ? '' : t < 1.4 ? '3' : t < 2.3 ? '2' : t < 3.2 ? '1' : '';
	const pop = 1 + 0.5 * (1 - ramp((t - 0.5) % 0.9, 0, 0.2));
	const p = mix(
		pose(),
		s < 0
			? A({
					hy: HIP + (0.5 + 0.5 * ramp(t, 0.5, 2.7)) * Math.abs(sin(t * 7)),
					eye: [0.8, 0.7],
					hl: [-3.4, -4 + sin(t * 14)],
					hr: [3.4, -4 - sin(t * 14)],
				})
			: pose({ hy: HIP + 4 * Math.abs(sin(s * 6)) * (1 - ramp(s, 0.8, 0.5)), ...TADA }),
		k
	);
	const props: Prop[] = [
		{ d: 'M0 0v-38', x: 15, w: 0.8, o: k, back: true },
		dot(15, lerp(38, 20, ramp(t, 0.5, 2.7)), 3.2, ORANGE, k),
		wear(p, HAT, { fill: ORANGE, w: 0.6, o: k }),
	];
	if (count) props.push({ ...txt(count, 25, 21, k, 8), s: pop });
	if (s >= 0) {
		props.push(txt(String(new Date().getFullYear() + 1), 28, 21, k * (1 - ramp(s, 1.2, 0.4)), 6, ORANGE));
		for (let i = 0; i < 16; i++) {
			const a = i * 2.4;
			const v = 22 + ((i * 7) % 5) * 5;
			props.push({
				d: rect(-1, -1, 2, 2),
				x: 15 + cos(a) * v * s,
				y: 20 + sin(a) * v * s + 14 * s - 34 * s * s,
				r: s * (6 + i),
				fill: [ORANGE, INK, PEACH][i % 3],
				stroke: 'none',
				o: 1 - ramp(s, 0.9, 0.5),
			});
		}
	}
	return { pose: p, props };
}, 'winter');

export const quests: Record<string, () => Act> = {
	motorbike,
	piano,
	plane,
	swim,
	skydive,
	bungee,
	ppt,
	karaoke,
	poker,
	gun,
	marathon,
	salsa,
	ironman,
	rpg,
	bicycle,
	coffee,
	ski,
	movie,
	skinny,
	scuba,
	read,
	travel,
	improv,
	chess,
	valorant,
	spanish,
	type,
	code,
	pc,
	cube,
	nye,
};
