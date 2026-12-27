// The little man's skeleton. A pose is a handful of numbers; bones() turns one
// into the points the drawing needs. Units are CSS pixels, origin is the ground under his feet,
// y points up. Angles are radians, positive = tipping to the right (clockwise).

export type V = [number, number];

export interface Pose {
	hx: number; // hip, relative to where he is standing
	hy: number;
	rot: number; // whole body, about the hip
	lean: number; // torso, on top of rot
	head: V; // head offset, in the torso's frame
	eye: V; // where the eyes point, -1..1
	gz: number; // how much the eyes follow the pointer, 0..1
	shut: number; // eyes shut above 0.5
	fl: V; // feet, relative to the hip, in the body's frame
	fr: V;
	hl: V; // hands, relative to the shoulder, in the torso's frame
	hr: V;
	turn?: number; // 0..1: turned side on, so both knees bend to his left
}

export const HIP = 10.9;
export const TORSO = 9;
export const NECK = 1.2;
export const HEAD = 3.4;
export const ARM = 5.4; // each half
export const LEG = 5.6;
export const SHOULDER = HIP + TORSO;
export const SKULL = 6.5; // from the middle of his head to the top of his hair
export const TOP = SHOULDER + NECK + HEAD + SKULL;
const SHOULDERS = 2.6; // half the width across them
const HIPS = 1.7;

export const STAND: Pose = {
	hx: 0,
	hy: HIP,
	rot: 0,
	lean: 0,
	head: [0, 0],
	eye: [0, 0],
	gz: 1,
	shut: 0,
	fl: [-2, -HIP],
	fr: [2, -HIP],
	hl: [-4.4, -9.4],
	hr: [4.4, -9.4],
};

export const pose = (o: Partial<Pose> = {}): Pose => ({ ...STAND, ...o });

// Feet flat on the ground with the hip at height h.
export const crouch = (h: number, spread = 2.6): Partial<Pose> => ({
	hy: h,
	fl: [-spread, -h],
	fr: [spread, -h],
});

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpV = (a: V, b: V, t: number): V => [
	lerp(a[0], b[0], t),
	lerp(a[1], b[1], t),
];

export const mix = (a: Pose, b: Pose, t: number): Pose => ({
	hx: lerp(a.hx, b.hx, t),
	hy: lerp(a.hy, b.hy, t),
	rot: lerp(a.rot, b.rot, t),
	lean: lerp(a.lean, b.lean, t),
	head: lerpV(a.head, b.head, t),
	eye: lerpV(a.eye, b.eye, t),
	gz: lerp(a.gz, b.gz, t),
	shut: lerp(a.shut, b.shut, t),
	fl: lerpV(a.fl, b.fl, t),
	fr: lerpV(a.fr, b.fr, t),
	hl: lerpV(a.hl, b.hl, t),
	hr: lerpV(a.hr, b.hr, t),
	turn: lerp(a.turn ?? 0, b.turn ?? 0, t),
});

export type Ease = (t: number) => number;
export const ease = {
	lin: (t: number) => t,
	io: (t: number) => t * t * (3 - 2 * t),
	in: (t: number) => t * t,
	out: (t: number) => 1 - (1 - t) * (1 - t),
};

// A key is [time, pose, ease into this key].
export type Key = [number, Pose, Ease?];

export function track(keys: Key[], t: number): Pose {
	if (t <= keys[0][0]) return keys[0][1];
	let i = keys.length - 1;
	while (i > 0 && keys[i][0] > t) i--;
	if (i === keys.length - 1) return keys[i][1];
	const [t0, a] = keys[i];
	const [t1, b, e = ease.io] = keys[i + 1];
	return mix(a, b, e(clamp((t - t0) / (t1 - t0))));
}

// Rotate clockwise (y is up).
export const rcw = (v: V, a: number): V => {
	const c = Math.cos(a);
	const s = Math.sin(a);
	return [v[0] * c + v[1] * s, -v[0] * s + v[1] * c];
};

// Two equal bones from the origin to `to`. The joint bends outward (side) and,
// when that is ambiguous, up or down (tie). The bend eases through zero rather
// than snapping, which reads as the limb turning out of the page.
function limb(to: V, len: number, side: number, tie: number): [V, V] {
	const d = Math.hypot(to[0], to[1]);
	const reach = clamp(d, 0.001, len * 2 - 0.001);
	const dir: V = d < 0.001 ? [0, -1] : [to[0] / d, to[1] / d];
	const perp: V = [-dir[1], dir[0]];
	const bend = clamp(3 * (side * perp[0] + tie * perp[1]), -1, 1);
	const h = Math.sqrt(len * len - (reach * reach) / 4) * bend;
	return [
		[(dir[0] * reach) / 2 + perp[0] * h, (dir[1] * reach) / 2 + perp[1] * h],
		[dir[0] * reach, dir[1] * reach],
	];
}

// Everything the drawing needs, in his own space (y up). Each limb is
// [root, joint, end].
export interface Bones {
	hip: V;
	sh: V;
	rot: number;
	angle: number; // of the torso and head: rot + lean
	head: V;
	al: [V, V, V];
	ar: [V, V, V];
	ll: [V, V, V];
	lr: [V, V, V];
	eye: V; // where he is looking, in the head's frame, -1..1
	shut: boolean;
}

// `look` is the direction of the pointer from his head, y up, length 0..1.
export function bones(p: Pose, look: V = [0, 0]): Bones {
	const a = p.rot + p.lean;
	const add = (o: V, v: V, ang: number): V => {
		const r = rcw(v, ang);
		return [o[0] + r[0], o[1] + r[1]];
	};
	const hip: V = [p.hx, p.hy];
	const sh = add(hip, [0, TORSO], a);
	// Hands and feet are given from the middle of the shoulders and hips; the
	// limbs themselves start a little to either side.
	const chain = (
		o: V,
		ang: number,
		off: number,
		to: V,
		len: number,
		side: number,
		tie: number
	): [V, V, V] => {
		const [mid, end] = limb([to[0] - off, to[1]], len, side, tie);
		return [
			add(o, [off, 0], ang),
			add(o, [off + mid[0], mid[1]], ang),
			add(o, [off + end[0], end[1]], ang),
		];
	};
	const lk = rcw(look, -a);
	let ex = p.eye[0] + p.gz * lk[0];
	let ey = p.eye[1] + p.gz * lk[1];
	const m = Math.hypot(ex, ey);
	if (m > 1) {
		ex /= m;
		ey /= m;
	}
	return {
		hip,
		sh,
		rot: p.rot,
		angle: a,
		head: add(sh, [p.head[0], NECK + HEAD + p.head[1]], a),
		al: chain(sh, a, -SHOULDERS, p.hl, ARM, -1, -0.35),
		ar: chain(sh, a, SHOULDERS, p.hr, ARM, 1, -0.35),
		ll: chain(hip, p.rot, -HIPS, p.fl, LEG, lerp(-1, 1, p.turn ?? 0), 0.3),
		lr: chain(hip, p.rot, HIPS, p.fr, LEG, 1, 0.3),
		eye: [ex, ey],
		shut: p.shut > 0.5,
	};
}

// Where the ends of him are.
export function joints(p: Pose) {
	const b = bones(p);
	return {
		hip: b.hip,
		sh: b.sh,
		angle: b.angle,
		head: b.head,
		hl: b.al[2],
		hr: b.ar[2],
		fl: b.ll[2],
		fr: b.lr[2],
	};
}

// The same pose with hands or feet sent to points in his space, which is the
// easy way to have him hold something. Do this last: it reads the hip, the
// lean and the turn as they stand.
export function aim(
	p: Pose,
	to: { hl?: V; hr?: V; fl?: V; fr?: V }
): Pose {
	const a = p.rot + p.lean;
	const s = rcw([0, TORSO], a);
	const sh: V = [p.hx + s[0], p.hy + s[1]];
	const rel = (w: V, o: V, ang: number): V =>
		rcw([w[0] - o[0], w[1] - o[1]], -ang);
	const q = { ...p };
	if (to.hl) q.hl = rel(to.hl, sh, a);
	if (to.hr) q.hr = rel(to.hr, sh, a);
	if (to.fl) q.fl = rel(to.fl, [p.hx, p.hy], p.rot);
	if (to.fr) q.fr = rel(to.fr, [p.hx, p.hy], p.rot);
	return q;
}
