// Things he holds, wears or stands next to. A prop is a path (or a bit of
// text) placed at a point in his space: origin under his feet, y up. The path
// itself is written the SVG way, y down, around its own origin.

import { Pose, V } from './rig';

export interface Prop {
	d?: string;
	who?: Pose; // another person, standing at x
	text?: string;
	x?: number;
	y?: number;
	r?: number; // radians, clockwise
	s?: number; // scale
	sy?: number; // extra vertical scale, for squashing
	o?: number; // opacity
	fill?: string;
	stroke?: string;
	w?: number; // stroke width
	size?: number; // font size, for text
	back?: boolean; // behind him rather than in front
}

export const INK = '#16161a';
export const ORANGE = '#f97316';
export const PEACH = '#fdba74';
export const PALE = '#ffedd5';
export const GREY = '#9ca3af';
export const SMOKE = '#d4d4d4';
export const BLUE = '#3f9ad8';
export const SKY = '#d3eafa';
export const YELLOW = '#f6d45a';
export const WOOD = '#a8743c';
export const RED = '#d2232a';
export const GREEN = '#0f7b46';

export const n = (x: number) => Math.round(x * 100) / 100;

export const circ = (cx: number, cy: number, r: number) =>
	`M${n(cx - r)} ${n(cy)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

export const rect = (x: number, y: number, w: number, h: number) =>
	`M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;

// A line between two points in his space (so: y up).
export const line = (a: V, b: V) =>
	`M${n(a[0])} ${n(-a[1])}L${n(b[0])} ${n(-b[1])}`;

// Something to sit on. Its feet are at the origin.
export const BENCH =
	rect(-10, -6.4, 15.5, 2.6) + rect(-8.4, -3.8, 1.8, 3.8) + rect(2, -3.8, 1.8, 3.8);
export const bench = (x: number, o = 1): Prop => ({
	d: BENCH,
	x,
	o,
	fill: WOOD,
	back: true,
});

export const dot = (
	x: number,
	y: number,
	r: number,
	fill: string = ORANGE,
	o = 1
): Prop => ({ d: circ(0, 0, r), x, y, fill, stroke: 'none', o });

export const txt = (
	text: string,
	x: number,
	y: number,
	o = 1,
	size = 5,
	fill: string = INK
): Prop => ({ text, x, y, o, size, fill });
