// How he is drawn. The skeleton is rasterised at a very low resolution, every
// pixel is snapped to a small palette, and the result is scaled up without
// smoothing. That gives hand-pixelled-looking art for any pose, with no sprite
// sheet to maintain. Only his head is an actual sprite.

import {
	BLUE,
	GREY,
	INK,
	ORANGE,
	PALE,
	PEACH,
	Prop,
	SKY,
	SMOKE,
	WOOD,
	YELLOW,
} from './props';
import { Bones, Pose, V, bones } from './rig';

// The stage, in art pixels. He stands at (OX, OY); one art pixel is PX CSS
// pixels on the page.
export const ART_W = 92;
export const ART_H = 98;
export const OX = 18;
export const OY = 52;
export const PX = 1.5;

interface Style {
	out: string;
	skin: string;
	shirt: string;
	shirtDark: string;
	trim: string;
	shorts: string;
	shoe: string;
	sleeve: 'short' | 'long' | 'none';
	legs: 'short' | 'long' | 'brief'; // to the knee, to the ankle, or barely
	band: boolean; // the stripe across the chest
	collar: boolean;
	tie?: string;
	glove?: string;
	hat?: string[]; // drawn over the top of his head; C and c take hatInk
	hatInk?: [string, string];
	head: string[];
	face: string[]; // the two rows across the eyes, which slide as he looks
	ink: Record<string, string>;
}

const OUT = '#1c1418';
const SKIN = '#f2c8a2';
const SKIN_DARK = '#d09c70';

// Dark curly hair, sunglasses, beard, the red and green shirt.
const ME: Style = {
	out: OUT,
	skin: SKIN,
	shirt: '#d2232a',
	shirtDark: '#98141c',
	trim: '#0f7b46',
	shorts: '#26262c',
	shoe: '#f2f2f2',
	sleeve: 'short',
	legs: 'short',
	band: true,
	collar: true,
	head: [
		'..KKK.KKK..',
		'.KHhHKHHhK.',
		'KHhHHhHHHhK',
		'KHHhHHHhHHK',
		'KHHSSSSSHHK',
		'KHSSSSSSSHK',
		'KGSSSSSSSGK',
		'KSSSSSSSSSK',
		'KSBSSsSSBSK',
		'KBBBBbBBBBK',
		'.KBBBBBBBK.',
		'..KKBBBKK..',
		'....KKK....',
	],
	face: ['GGGGGGG', 'GGg.GGg'],
	ink: {
		K: OUT,
		H: '#140d0a',
		h: '#33221a',
		S: SKIN,
		s: SKIN_DARK,
		B: '#1c120e',
		b: '#0c0806',
		G: '#0c0c10',
		g: '#8fa8c0',
	},
};

// Whoever he meets.
const STRANGER: Style = {
	out: OUT,
	skin: '#f0c090',
	shirt: '#2f62b8',
	shirtDark: '#1f4288',
	trim: '#f2f2f2',
	shorts: '#3c4250',
	shoe: '#f2f2f2',
	sleeve: 'short',
	legs: 'long',
	band: true,
	collar: false,
	head: [
		'...KKKKK...',
		'.KKHHHHHKK.',
		'KHHhHHHhHHK',
		'KHHHHHHHHHK',
		'KHSSSSSSSHK',
		'KSSSSSSSSSK',
		'KSSSSSSSSSK',
		'KSSSSSSSSSK',
		'KSSSSsSSSSK',
		'KSSSSSSSSSK',
		'.KSSsssSSK.',
		'..KKSSSKK..',
		'....KKK....',
	],
	face: ['.E...E.', '.......'],
	ink: {
		K: OUT,
		H: '#c8a040',
		h: '#e8c868',
		S: '#f0c090',
		s: '#c08858',
		E: OUT,
	},
};

// Hats, on the same grid as his head.
const CAP = ['..KKKKKKK..', '.KCCCCCCCK.', 'KCCCCCCCCCK', 'KCCCCCCCCCK'];
const BEANIE = [...CAP.slice(0, 3), 'KcccccccccK', 'KKKKKKKKKKK'];
const HELMET = ['..KKKKKKK..', '.KCCcCCcCK.', 'KCCcCCcCCCK', 'KKKKKKKKKKK'];
const FULL_HELMET = [
	'..KKKKKKK..',
	'.KCCCCCCCK.',
	'KCCCCCCCCCK',
	'KCCCCCCCCCK',
	'KCcccccccCK',
	'KCK.....KCK',
	'KCK.....KCK',
	'KCK.....KCK',
	'KCKKKKKKKCK',
	'KCCCCCCCCCK',
	'.KCCCCCCCK.',
	'..KKKKKKK..',
];
const PEAKED = ['..KKKKKKK..', '.KCCCcCCCK.', 'KCCCCCCCCCK', 'KKKKKKKKKKK', 'KcccccccccK'];
const BAND = ['', '', '', 'KCCCCCCCCCK'];
const BERET = ['.KKKKKKK...', 'KCCCCCCCKK.', 'KKKKKKKKKKK'];

const DARK = '#16161a';
const NAVY = '#1f4288';
const SLATE = '#3c4250';
const WHITE = '#f2f2f2';
// Him before the beard and the sunglasses.
const YOUNG_HEAD = [
	...ME.head.slice(0, 6),
	'KSSSSSSSSSK',
	'KSSSSSSSSSK',
	'KSSSSSSSSSK',
	'KSSSsssSSSK',
	'.KSSSSSSSK.',
	'..KKKKKKK..',
	'...........',
];
const EYES = ['.E...E.', '.E...E.'];
const bareFaced = { ...ME.ink, E: OUT };

const tinted = (lens: string, glint: string) => ({ ...ME.ink, G: lens, g: glint });

// What he changes into. Each is his usual look with a few things swapped.
const OUTFITS: Record<string, Partial<Style>> = {
	swim: {
		shirt: SKIN, shirtDark: SKIN_DARK, band: false, collar: false, sleeve: 'none',
		shorts: BLUE, legs: 'brief', shoe: SKIN,
		hat: CAP, hatInk: [BLUE, NAVY], ink: tinted(NAVY, SKY),
	},
	bare: {
		shirt: SKIN, shirtDark: SKIN_DARK, band: false, collar: false, sleeve: 'none',
		shorts: SKIN, legs: 'brief', shoe: SKIN,
	},
	cycling: {
		shirt: YELLOW, shirtDark: '#c9a52e', trim: WHITE, shorts: DARK, shoe: DARK,
		hat: HELMET, hatInk: ['#d2232a', '#98141c'],
	},
	tri: {
		shirt: DARK, shirtDark: '#111111', trim: '#d2232a', sleeve: 'none',
		shorts: DARK, legs: 'brief',
	},
	ski: {
		shirt: BLUE, shirtDark: NAVY, trim: WHITE, sleeve: 'long',
		shorts: SLATE, legs: 'long', shoe: DARK, glove: DARK,
		hat: BEANIE, hatInk: [ORANGE, WHITE], ink: tinted(ORANGE, YELLOW),
	},
	biker: {
		shirt: DARK, shirtDark: '#111111', band: false, collar: false, sleeve: 'long',
		shorts: SLATE, legs: 'long', shoe: DARK, glove: DARK,
		hat: FULL_HELMET, hatInk: ['#d2232a', DARK],
	},
	jumpsuit: {
		shirt: ORANGE, shirtDark: '#c2570c', trim: WHITE, sleeve: 'long',
		shorts: ORANGE, legs: 'long', shoe: DARK, glove: DARK,
		hat: FULL_HELMET, hatInk: [WHITE, DARK],
	},
	wetsuit: {
		shirt: DARK, shirtDark: '#111111', trim: BLUE, sleeve: 'long',
		shorts: DARK, legs: 'long', shoe: DARK,
	},
	runner: {
		shirt: WHITE, shirtDark: SMOKE, trim: '#d2232a', sleeve: 'none',
		shorts: SLATE, legs: 'brief', hat: BAND, hatInk: ['#d2232a', '#d2232a'],
	},
	suit: {
		shirt: DARK, shirtDark: '#111111', band: false, trim: WHITE, tie: '#d2232a',
		sleeve: 'long', shorts: DARK, legs: 'long', shoe: DARK,
	},
	pilot: {
		shirt: WHITE, shirtDark: SMOKE, band: false, trim: DARK, tie: DARK,
		shorts: NAVY, legs: 'long', shoe: DARK, hat: PEAKED, hatInk: [NAVY, DARK],
	},
	soldier: {
		shirt: '#5d6b3a', shirtDark: '#434e28', band: false, collar: false, sleeve: 'none',
		shorts: '#7a7448', legs: 'long', shoe: '#3a2418',
		hat: BAND, hatInk: ['#d2232a', '#d2232a'],
	},
	// The eras of the life story on the home page.
	kid: {
		head: YOUNG_HEAD, face: EYES, ink: bareFaced,
		shirt: YELLOW, shirtDark: '#c9a52e', band: false, collar: false,
		shorts: BLUE,
	},
	teen: {
		head: YOUNG_HEAD, face: EYES, ink: bareFaced,
		shirt: WHITE, shirtDark: SMOKE, band: false, trim: NAVY, tie: NAVY,
		shorts: NAVY, legs: 'long', shoe: DARK,
	},
	student: {
		face: EYES, ink: bareFaced,
		shirt: SLATE, shirtDark: '#2a2e3a', band: false, trim: GREY, sleeve: 'long',
		shorts: NAVY, legs: 'long',
	},
	buff: { collar: false, sleeve: 'none' },
	hoodie: {
		shirt: SLATE, shirtDark: '#2a2e3a', band: false, trim: GREY, sleeve: 'long',
	},
	dancer: {
		shirt: WHITE, shirtDark: SMOKE, band: false, trim: DARK, sleeve: 'long',
		shorts: DARK, legs: 'long', shoe: DARK,
	},
	mime: {
		shirt: WHITE, shirtDark: SMOKE, trim: DARK, sleeve: 'long',
		shorts: DARK, legs: 'long', shoe: DARK, glove: WHITE,
		hat: BERET, hatInk: [DARK, DARK],
	},
	winter: {
		shirt: NAVY, shirtDark: '#16306a', band: false, trim: ORANGE, sleeve: 'long',
		shorts: SLATE, legs: 'long', shoe: DARK, glove: ORANGE,
	},
};
const styles = new Map<string, Style>(
	Object.entries(OUTFITS).map(([k, o]) => [k, { ...ME, ...o }])
);

const hex = (c: string) => parseInt(c.slice(1), 16);
const PALETTE = Array.from(
	new Set(
		[ME, STRANGER, ...Array.from(styles.values())]
			.flatMap((s) => [
				s.out,
				s.skin,
				s.shirt,
				s.shirtDark,
				s.trim,
				s.shorts,
				s.shoe,
				...Object.values(s.ink),
				...(s.hatInk ?? []),
				...(s.tie ? [s.tie] : []),
				...(s.glove ? [s.glove] : []),
			])
			.concat([INK, ORANGE, PEACH, PALE, GREY, SMOKE, BLUE, SKY, YELLOW, WOOD, '#ffffff', '#111111'])
	)
).map(hex);

function sprite(rows: string[], ink: Record<string, string>) {
	const c = document.createElement('canvas');
	c.width = rows[0].length;
	c.height = rows.length;
	const x = c.getContext('2d')!;
	rows.forEach((row, j) =>
		row.split('').forEach((ch, i) => {
			if (!ink[ch]) return;
			x.fillStyle = ink[ch];
			x.fillRect(i, j, 1, 1);
		})
	);
	return c;
}

export function makeRenderer(canvas: HTMLCanvasElement) {
	const K = Math.max(2, Math.round(PX * (window.devicePixelRatio || 1)));
	canvas.width = ART_W * K;
	canvas.height = ART_H * K;
	canvas.style.width = `${ART_W * PX}px`;
	canvas.style.height = `${ART_H * PX}px`;
	const out = canvas.getContext('2d')!;
	const art = document.createElement('canvas');
	art.width = ART_W;
	art.height = ART_H;
	const a = art.getContext('2d', { willReadFrequently: true })!;
	const font = getComputedStyle(document.body).fontFamily;

	const looks = new Map(
		[ME, STRANGER, ...Array.from(styles.values())].map((s) => [
			s,
			{
				head: sprite(s.head, s.ink),
				face: sprite(s.face, s.ink),
				hat:
					s.hat &&
					sprite(
						s.hat.map((r) => r.padEnd(11, '.')),
						{ K: OUT, C: s.hatInk![0], c: s.hatInk![1] }
					),
			},
		])
	);
	const paths = new Map<string, Path2D>();
	const path = (d: string) => {
		let p = paths.get(d);
		if (!p) {
			if (paths.size > 400) paths.clear();
			paths.set(d, (p = new Path2D(d)));
		}
		return p;
	};
	const snapped = new Map<number, number>();

	const person = (b: Bones, s: Style, ox: number) => {
		const X = (v: V) => OX + ox + v[0];
		const Y = (v: V) => OY - v[1];
		const stroke = (pts: V[], w: number, c: string) => {
			a.strokeStyle = c;
			a.lineWidth = w;
			a.beginPath();
			pts.forEach((p, i) => (i ? a.lineTo(X(p), Y(p)) : a.moveTo(X(p), Y(p))));
			a.stroke();
		};
		const toward = (p: V, q: V, d: number): V => {
			const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
			return [p[0] + ((q[0] - p[0]) * d) / l, p[1] + ((q[1] - p[1]) * d) / l];
		};
		const turn = (v: V, ang: number): V => {
			const c = Math.cos(ang);
			const n = Math.sin(ang);
			return [v[0] * c + v[1] * n, -v[0] * n + v[1] * c];
		};
		a.lineCap = 'round';
		a.lineJoin = 'round';

		// Legs: shorts to the knee, then shin, then a shoe.
		([b.ll, b.lr] as const).forEach(([root, knee, foot], i) => {
			const ankle = toward(foot, knee, 2.2);
			const up = turn([0, 1.5], b.rot);
			const side = turn([i ? 2.6 : -2.6, 0], b.rot);
			const heel: V = [foot[0] + up[0], foot[1] + up[1]];
			const toe: V = [heel[0] + side[0], heel[1] + side[1]];
			stroke([root, knee, ankle], 5, s.out);
			stroke([heel, toe], 3.8, s.out);
			stroke([knee, ankle], 2.6, s.legs === 'long' ? s.shorts : s.skin);
			if (s.legs === 'brief') {
				stroke([root, knee], 2.6, s.skin);
				stroke([root, toward(root, knee, 1.6)], 3, s.shorts);
			} else stroke([root, knee], 3, s.shorts);
			stroke([heel, toe], 1.8, s.shoe);
		});

		// Torso, in its own frame: the hip is the origin and up is -y.
		a.save();
		a.translate(X(b.hip), Y(b.hip));
		a.rotate(b.angle);
		a.beginPath();
		a.moveTo(-3.4, -9.6);
		a.lineTo(3.4, -9.6);
		a.lineTo(3, 0.6);
		a.lineTo(-3, 0.6);
		a.closePath();
		a.strokeStyle = s.out;
		a.lineWidth = 2;
		a.stroke();
		a.fillStyle = s.shirt;
		a.fill();
		a.fillStyle = s.shirtDark;
		a.fillRect(2, -9.4, 1.2, 8.4);
		a.fillStyle = s.trim;
		if (s.band) a.fillRect(-3.3, -6.4, 6.6, 1.8);
		if (s.collar) a.fillRect(-1.5, -10, 3, 1.2);
		if (s.tie) {
			a.fillRect(-2.2, -9.6, 4.4, 2);
			a.fillStyle = s.tie;
			a.fillRect(-0.7, -9.2, 1.4, 5.4);
		}
		a.fillStyle = s.shorts;
		a.fillRect(-3, -1.2, 6, 2);
		a.restore();

		// Arms: sleeve with a cuff, forearm.
		[b.al, b.ar].forEach(([root, elbow, hand]) => {
			stroke([root, elbow, hand], 4.8, s.out);
			if (s.sleeve === 'long') {
				stroke([root, elbow, hand], 2.8, s.shirt);
				stroke([toward(hand, elbow, 1.4), hand], 2.8, s.trim);
			} else if (s.sleeve === 'none') {
				stroke([root, elbow, hand], 2.4, s.skin);
			} else {
				stroke([elbow, hand], 2.4, s.skin);
				stroke([root, elbow], 2.8, s.shirt);
				stroke([toward(elbow, root, 1.6), elbow], 2.8, s.trim);
			}
		});

		// Head. Kept square to the pixel grid unless he is properly tilted.
		const look = looks.get(s)!;
		const ang = Math.abs(b.angle) < 0.13 ? 0 : b.angle;
		let cx = X(b.head);
		let cy = Y(b.head);
		if (!ang) {
			cx = Math.round(cx - 0.5) + 0.5;
			cy = Math.round(cy - 0.5) + 0.5;
		}
		a.save();
		a.imageSmoothingEnabled = false;
		a.translate(cx, cy);
		a.rotate(ang);
		a.drawImage(look.head, -5.5, -6.5);
		a.drawImage(
			look.face,
			-3.5 + Math.round(b.eye[0] * 1.3),
			-0.5 + Math.round(-b.eye[1] * 0.8)
		);
		if (look.hat) a.drawImage(look.hat, -5.5, -6.5);
		a.restore();

		// Hands go on top of everything, so they show in front of his face.
		[b.al, b.ar].forEach(([, , hand]) => {
			a.fillStyle = s.out;
			a.beginPath();
			a.arc(X(hand), Y(hand), 2.1, 0, 7);
			a.fill();
			a.fillStyle = s.glove ?? s.skin;
			a.beginPath();
			a.arc(X(hand), Y(hand), 1.25, 0, 7);
			a.fill();
		});
	};

	const text: Prop[] = [];
	const prop = (pr: Prop) => {
		// No half-transparent pixels in pixel art: things are there or not.
		if ((pr.o ?? 1) < 0.35 && pr.text === undefined) return;
		if (pr.text !== undefined) return void text.push(pr);
		if (pr.who) return person(bones(pr.who), STRANGER, pr.x ?? 0);
		const s = pr.s ?? 1;
		if (!pr.d || s < 0.05) return;
		a.save();
		a.lineCap = 'round';
		a.lineJoin = 'round';
		a.translate(OX + (pr.x ?? 0), OY - (pr.y ?? 0));
		if (pr.r) a.rotate(pr.r);
		a.scale(s, s * (pr.sy ?? 1));
		const p = path(pr.d);
		if (pr.fill && pr.fill !== 'none') {
			a.fillStyle = pr.fill;
			a.fill(p);
		}
		if (pr.stroke !== 'none') {
			a.strokeStyle = pr.stroke ?? INK;
			a.lineWidth = Math.max((pr.w ?? 1) * s, 1) / s;
			a.stroke(p);
		}
		a.restore();
	};

	return (p: Pose, look: V, props: Prop[], outfit?: string) => {
		a.clearRect(0, 0, ART_W, ART_H);
		text.length = 0;
		props.filter((q) => q.back).forEach(prop);
		person(bones(p, look), (outfit && styles.get(outfit)) || ME, 0);
		props.filter((q) => !q.back).forEach(prop);

		// Hard edges and a fixed palette.
		const img = a.getImageData(0, 0, ART_W, ART_H);
		const d = img.data;
		for (let i = 0; i < d.length; i += 4) {
			if (d[i + 3] < 128) {
				d[i + 3] = 0;
				continue;
			}
			const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
			let c = snapped.get(key);
			if (c === undefined) {
				let best = Infinity;
				c = 0;
				for (const q of PALETTE) {
					const dr = (q >> 16) - d[i];
					const dg = ((q >> 8) & 255) - d[i + 1];
					const db = (q & 255) - d[i + 2];
					const dist = dr * dr + dg * dg + db * db;
					if (dist < best) {
						best = dist;
						c = q;
					}
				}
				if (snapped.size > 6000) snapped.clear();
				snapped.set(key, c);
			}
			d[i] = c >> 16;
			d[i + 1] = (c >> 8) & 255;
			d[i + 2] = c & 255;
			d[i + 3] = 255;
		}
		a.putImageData(img, 0, 0);

		out.clearRect(0, 0, canvas.width, canvas.height);
		out.imageSmoothingEnabled = false;
		out.drawImage(art, 0, 0, canvas.width, canvas.height);

		// Words stay as real text, or they would be unreadable at this size.
		out.textAlign = 'center';
		for (const t of text) {
			out.globalAlpha = Math.max(0, Math.min(1, t.o ?? 1));
			out.fillStyle = t.fill ?? INK;
			out.font = `600 ${((t.size ?? 5) * (t.s ?? 1) * K).toFixed(1)}px ${font}`;
			out.fillText(t.text!, (OX + (t.x ?? 0)) * K, (OY - (t.y ?? 0)) * K);
		}
		out.globalAlpha = 1;
	};
}
