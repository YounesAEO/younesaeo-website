// The things he can do. An act is a function of time that returns a pose and
// any props he is holding. Add a new one here, then name it in a `data-me`
// attribute on the element that should set it off.

import {
	Key,
	Pose,
	SHOULDER,
	STAND,
	TOP,
	V,
	clamp,
	crouch,
	ease,
	lerp,
	pose,
	track,
} from './rig';
import { ORANGE, PALE, Prop, circ, rect } from './props';
import { quests } from './quests';

export type { Prop };

const BALL = circ(0, 0, 2);
const MAIL = rect(-4.5, -3, 9, 6) + 'M-4.5 -3L0 0.6L4.5 -3';

export interface Frame {
	pose: Pose;
	props?: Prop[];
	outfit?: string; // one of the outfits in draw.ts
	done?: boolean;
}

export type Act = (t: number, dt: number) => Frame;

// A pose for the middle of an act: eyes off the pointer unless told otherwise.
const A = (o: Partial<Pose> = {}): Pose => pose({ gz: 0, ...o });

const TADA: Partial<Pose> = { hl: [-6.5, 6], hr: [6.5, 6] };

/* ----------------------------------------------------------------- hop --- */

// How he gets from one line to another. u runs 0..1; the caller moves the
// ground under him while `air` is between 0 and 1 and adds the arc's height.
export const HOP_UP = 0.18;
export const HOP_DOWN = 0.86;

export function hopPose(u: number, dx: number): Pose {
	const lean = clamp(dx / 250, -0.3, 0.3);
	const keys: Key[] = [
		[0, STAND],
		[HOP_UP, pose({ ...crouch(7.2), hl: [-4.5, -6.5], hr: [4.5, -6.5] })],
		[
			0.3,
			pose({
				hy: 10.5,
				lean,
				fl: [-2.2, -9],
				fr: [2.2, -9],
				hl: [-4, 7],
				hr: [4, 7],
			}),
			ease.out,
		],
		[
			0.5,
			pose({
				hy: 9.5,
				lean,
				fl: [-2.6, -6],
				fr: [2.6, -6],
				hl: [-5, 5.5],
				hr: [5, 5.5],
			}),
		],
		[
			0.75,
			pose({
				hy: 10.5,
				lean: lean / 2,
				fl: [-2.2, -10],
				fr: [2.2, -10],
				hl: [-5.5, 3],
				hr: [5.5, 3],
			}),
		],
		[HOP_DOWN, pose({ ...crouch(7), hl: [-5, -4], hr: [5, -4] }), ease.in],
		[1, STAND],
	];
	return track(keys, u);
}

/* ---------------------------------------------------------------- jump --- */

const jump = (): Act => {
	const keys: Key[] = [
		[0, pose()],
		[0.14, pose({ ...crouch(7.5), hl: [-4.5, -6.5], hr: [4.5, -6.5] })],
		[
			0.36,
			pose({ hy: 21, fl: [-2.5, -9.5], fr: [2.5, -9.5], ...TADA }),
			ease.out,
		],
		[0.58, pose({ ...crouch(7.8), hl: [-5, -4], hr: [5, -4] }), ease.in],
		[0.78, pose()],
	];
	return (t) => ({ pose: track(keys, t), done: t > 0.8 });
};

/* --------------------------------------------------------------- cheer --- */

// For the quests that are already crossed off.
const cheer = (): Act => (t) => {
	const up = clamp(Math.min(t / 0.15, (1.15 - t) / 0.2));
	const bounce = 3.2 * Math.abs(Math.sin((Math.PI * t) / 0.36)) * up;
	const base = pose({ hy: STAND.hy + bounce });
	return {
		pose: {
			...base,
			hl: [lerp(-2.6, -5.8, up), lerp(-8.6, 7, up)],
			hr: [lerp(2.6, 5.8, up), lerp(-8.6, 7, up)],
		},
		done: t > 1.15,
	};
};

/* ---------------------------------------------------------------- mail --- */

// Pulls an envelope out of his pocket and holds it out.
const mail = (): Act => {
	const up: Partial<Pose> = { hr: [8, 5], lean: 0.06 };
	const keys: Key[] = [
		[0, pose()],
		[0.25, A({ hr: [1.2, -7.5], eye: [0.5, -0.8] })],
		[0.6, pose(up)],
		[2.0, pose(up)],
		[2.3, pose()],
	];
	const pocket: V = [1.2, SHOULDER - 7.5];
	const held: V = [11.5, SHOULDER + 8.5];
	return (t) => {
		const out = ease.io(clamp((t - 0.25) / 0.35));
		const away = ease.io(clamp((t - 2.0) / 0.3));
		const k = out * (1 - away);
		const bob = Math.sin(t * 5) * 0.4 * k;
		return {
			pose: track(keys, t),
			props:
				k > 0.02
					? [
							{
								d: MAIL,
								fill: PALE,
								w: 0.9,
								x: lerp(pocket[0], held[0], k),
								y: lerp(pocket[1], held[1], k) + bob,
								s: k,
							},
						]
					: [],
			done: t > 2.35,
		};
	};
};

/* -------------------------------------------------------------- juggle --- */

// A three ball cascade. Each ball is thrown from the inside of one hand,
// caught on the outside of the other, and carried back in.
const BEAT = 0.5; // seconds from one hand to the other
const AIR = 0.72; // share of a beat spent in the air
const HAND_Y = SHOULDER - 5.2;
const IN = 2.6;
const OUT = 6.6;
const PEAK = 21;
const G = 300;

const ballAt = (tau: number, i: number): { p: V; from: number; u: number } => {
	const ph = tau + (2 * i) / 3;
	const k = Math.floor(ph);
	const u = ph - k;
	const from = k % 2 === 0 ? 1 : -1;
	if (u < AIR) {
		const v = u / AIR;
		return {
			p: [lerp(from * IN, -from * OUT, v), HAND_Y + 4 * PEAK * v * (1 - v)],
			from,
			u,
		};
	}
	const v = (u - AIR) / (1 - AIR);
	return {
		p: [lerp(-from * OUT, -from * IN, v), HAND_Y - 1.6 * Math.sin(Math.PI * v)],
		from,
		u,
	};
};

const handAt = (tau: number, side: number): V => {
	let next = -1;
	for (let i = 0; i < 3; i++) {
		const b = ballAt(tau, i);
		if (-b.from !== side) continue;
		if (b.u >= AIR) return b.p; // holding this one
		next = Math.max(next, b.u);
	}
	// Empty: drift back out to meet the next ball.
	const gap = 2 / 3 - (1 - AIR);
	const v = next < 0 ? 0 : clamp(1 - (AIR - next) / gap);
	return [
		lerp(side * IN, side * OUT, ease.io(v)),
		HAND_Y + 1.2 * Math.sin(Math.PI * v),
	];
};

const juggle = (): Act => {
	const START = 0.3;
	const DROP = 3.7;
	const BONK = 0.38;
	let balls: { p: V; v: V }[] | null = null;
	let bonked = -1;
	let hit = 0;

	const fumble: Key[] = [
		[0, A()],
		[0.16, A({ hl: [-6, 3], hr: [6, 4], eye: [0, 1] }), ease.out],
		[
			BONK + 0.05,
			A({
				...crouch(9.4),
				head: [0, -1.3],
				shut: 1,
				hl: [-3.6, 6.6],
				hr: [3.6, 6.6],
			}),
		],
		[BONK + 0.5, A({ ...crouch(9.4), head: [0, -1.3], shut: 1, hl: [-3.6, 6.6], hr: [3.6, 6.6] })],
		[BONK + 0.85, A({ eye: [0.8, -0.8] })],
		[BONK + 1.2, A({ eye: [0.8, -0.8] })],
		[BONK + 1.5, pose({ hl: [-6.2, -2.5], hr: [6.2, -2.5], head: [0, 0.4] })],
		[BONK + 2.0, pose({ hl: [-6.2, -2.5], hr: [6.2, -2.5], head: [0, 0.4] })],
		[BONK + 2.3, pose()],
	];

	return (t, dt) => {
		if (t < DROP) {
			const tau = Math.max(0, t - START) / BEAT;
			const l = handAt(tau, -1);
			const r = handAt(tau, 1);
			const going = pose({
				gz: 0,
				eye: [Math.sin(tau * Math.PI) * 0.35, 0.85],
				hl: [l[0], l[1] - SHOULDER],
				hr: [r[0], r[1] - SHOULDER],
			});
			const k = ease.io(clamp(t / START));
			return {
				pose: track(
					[
						[0, STAND],
						[1, going],
					],
					k
				),
				props: [0, 1, 2].map((i) => {
					const b = ballAt(tau, i);
					return { d: BALL, fill: ORANGE, stroke: 'none', x: b.p[0], y: b.p[1], o: k };
				}),
			};
		}

		const s = t - DROP;
		if (!balls) {
			const tau = (DROP - START) / BEAT;
			const e = 0.01;
			balls = [0, 1, 2].map((i) => {
				const a = ballAt(tau - e, i).p;
				const b = ballAt(tau, i).p;
				return {
					p: b,
					v: [(b[0] - a[0]) / (e * BEAT), (b[1] - a[1]) / (e * BEAT)] as V,
				};
			});
			// The highest one comes down on his head.
			hit = balls.reduce((m, b, i) => (b.p[1] > balls![m].p[1] ? i : m), 0);
			const b = balls[hit];
			b.v = [
				(0 - b.p[0]) / BONK,
				(TOP + 1.3 - b.p[1]) / BONK + 0.5 * G * BONK,
			];
		}
		balls.forEach((b, i) => {
			b.v[1] -= G * dt;
			b.p = [b.p[0] + b.v[0] * dt, b.p[1] + b.v[1] * dt];
			if (i === hit && bonked < 0 && s >= BONK) {
				bonked = s;
				b.v = [42, 75];
			}
			if (b.p[1] < 2) {
				b.p[1] = 2;
				b.v = [b.v[0] * 0.8, Math.abs(b.v[1]) < 14 ? 0 : -b.v[1] * 0.5];
			}
		});
		const o = 1 - clamp((s - 1.5) / 0.6);
		return {
			pose: track(fumble, s),
			props: balls.map((b) => ({
				d: BALL,
				fill: ORANGE,
				stroke: 'none',
				x: b.p[0],
				y: b.p[1],
				o,
			})),
			done: s > BONK + 2.35,
		};
	};
};

/* ------------------------------------------------------------ backflip --- */

// Two big wind-ups, three quarters of a rotation, flat on his back.
const backflip = (): Act => {
	const H = Math.PI / 2;
	const splat = A({
		hx: 11,
		hy: 1.9,
		rot: 3 * H,
		head: [3.8, 0],
		fl: [-0.6, -10.6],
		fr: [2.8, -9],
		hl: [-0.4, -8.8],
		hr: [4.5, -3],
		shut: 1,
	});
	const settled: Pose = { ...splat, fr: [0.8, -11], hr: [0.5, -9] };
	// The same pose, said without the three quarter turn, so that sitting up
	// from it doesn't spin him back the way he came.
	const lying: Pose = {
		...settled,
		rot: 0,
		lean: -H,
		fl: [10.6, -0.6],
		fr: [11, 0.8],
	};
	const sit = A({
		hx: 11,
		hy: 1.9,
		lean: -0.12,
		fl: [8.6, -0.9],
		fr: [10, -0.9],
		hl: [-2.6, -8.7],
		hr: [3, -5.5],
		eye: [0, -0.3],
	});
	const keys: Key[] = [
		[0, A()],
		[0.22, A({ hl: [-3, 2.5], hr: [3, 2.5], eye: [0, 0.4] })],
		[0.45, A({ ...crouch(7.5), hl: [-5, -6.5], hr: [5, -6.5] })],
		[0.68, A({ hl: [-3, 3], hr: [3, 3], eye: [0, 0.4] })],
		[0.95, A({ ...crouch(6), hl: [-5.5, -5.5], hr: [5.5, -5.5], eye: [0, 0.6] })],
		[
			1.08,
			A({
				hx: 2,
				hy: 17,
				rot: 0.5,
				fl: [-2, -10.5],
				fr: [2, -10.5],
				hl: [-3, 8],
				hr: [3, 8],
			}),
			ease.out,
		],
		[
			1.25,
			A({
				hx: 5.5,
				hy: 23,
				rot: 2.6,
				fl: [-2.2, -5.5],
				fr: [2.2, -5.5],
				hl: [-3, -7],
				hr: [3, -7],
			}),
			ease.lin,
		],
		[
			1.42,
			A({
				hx: 9,
				hy: 15,
				rot: 4.1,
				fl: [-1.5, -9.5],
				fr: [1.5, -9.5],
				hl: [-7, 2],
				hr: [7, 2],
				eye: [0, -0.6],
			}),
			ease.lin,
		],
		[1.54, splat, ease.in],
		[1.64, { ...splat, hy: 3.8 }, ease.out],
		[1.76, splat, ease.in],
		[2.6, settled],
		[2.6, lying],
		[3.1, sit],
		[3.5, { ...sit, head: [0.6, 0] }],
		[3.62, { ...sit, head: [-0.6, 0] }],
		[3.74, { ...sit, head: [0.6, 0] }],
		[3.86, sit],
		[4.25, A({ hx: 9.5, ...crouch(6.5), lean: 0.2, hl: [-4, -7], hr: [4, -7] })],
		[4.5, A({ hx: 9 })],
		[4.66, A({ hx: 6.6, fr: [2.4, -9.6] })],
		[4.82, A({ hx: 4.3, fl: [-2.4, -9.6] })],
		[4.98, A({ hx: 2, fr: [2.4, -9.6] })],
		[5.14, pose()],
	];
	return (t) => ({ pose: track(keys, t), done: t > 5.2 });
};

/* ----------------------------------------------------------- handstand --- */

// Gets up there, wobbles, comes back down the way he went up, and then acts
// as though that was the plan.
const handstand = (): Act => {
	const HANDS = 13.8; // where his hands meet the ground
	const REACH = TORSO_AND_ARMS;
	const UP = 0.95;
	const DOWN = 2.6;

	const hold = (t: number): Pose => {
		const s = t - UP;
		const rot =
			Math.PI + (0.03 + 0.07 * s) * Math.sin(s * 6.5) - 0.05 * s * s;
		const k = Math.min(1, s);
		return A({
			hx: HANDS - REACH * Math.sin(rot),
			hy: -REACH * Math.cos(rot),
			rot,
			head: [0, -0.7],
			hl: [-3, GRIP],
			hr: [3, GRIP],
			fl: [-1.2 - 2.2 * Math.sin(s * 5) * k, -10.4],
			fr: [1.2 + 2.2 * Math.sin(s * 5 + 1.3) * k, -10.4],
			eye: [0, -0.5],
		});
	};

	const up: Key[] = [
		[0, A()],
		[0.3, A({ hl: [-2, 9], hr: [2, 9], eye: [0, 0.5] })],
		[
			0.6,
			A({
				lean: 2.25,
				hl: [-3, 7.2],
				hr: [3, 7.2],
				fl: [-4, -9],
				eye: [0, -0.5],
			}),
		],
		[UP, hold(UP)],
	];
	const down: Key[] = [
		[DOWN, hold(DOWN)],
		[
			2.82,
			A({
				hx: 7,
				hy: 13,
				rot: 1.5,
				lean: 1,
				hl: [-2, 7.5],
				hr: [2, 7.5],
				fl: [-3, -10],
				fr: [1.5, -10.5],
			}),
			ease.in,
		],
		[
			2.98,
			A({ hx: 1, ...crouch(7.2), lean: 0.45, hl: [-6, 2], hr: [6, 3] }),
			ease.lin,
		],
		[
			3.18,
			A({
				hx: -2,
				hy: 10.2,
				lean: -0.28,
				fl: [-2.5, -10.2],
				fr: [3, -10.2],
				hl: [-7, 3.5],
				hr: [6.5, -2],
			}),
			ease.out,
		],
		[
			3.4,
			A({
				hx: -0.8,
				hy: 10.6,
				lean: 0.14,
				fl: [-2.2, -10.6],
				fr: [2.2, -10.6],
				hl: [-6, -3],
				hr: [6.5, 4],
			}),
		],
		[3.6, A()],
		[3.8, pose(TADA)],
		[4.5, pose(TADA)],
		[4.75, pose()],
	];

	return (t) => ({
		pose: t < UP ? track(up, t) : t < DOWN ? hold(t) : track(down, t),
		done: t > 4.8,
	});
};

const GRIP = 10.6; // how far below the shoulders his hands are, upside down
const TORSO_AND_ARMS = SHOULDER - STAND.hy + GRIP;

export const acts: Record<string, () => Act> = {
	jump,
	cheer,
	mail,
	juggle,
	backflip,
	handstand,
	...quests,
};
