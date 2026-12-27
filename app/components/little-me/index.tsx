'use client';

import { useEffect, useRef } from 'react';
import { Act, HOP_DOWN, HOP_UP, Prop, acts, hopPose } from './acts';
import { OX, OY, PX, makeRenderer } from './draw';
import { ORANGE, bench, rect } from './props';
import {
	HEAD,
	NECK,
	Pose,
	SHOULDER,
	STAND,
	V,
	clamp,
	crouch,
	ease,
	joints,
	lerp,
	mix,
	pose,
} from './rig';

// A small pixel drawing of me that lives on the page's text baselines.
//
// He stands after the last nav link. Any element with `data-me` calls him
// over to the <MeSpot /> inside it; `data-me="juggle"` also has him perform
// that act when he lands. Add `data-me-on="click"` to wait for a click
// instead of a hover.

const GAP = 16; // px between the text and the middle of him
const ROOM = 44; // px he keeps clear of the right edge
const SIT_AFTER = 14; // seconds without the pointer moving
const SLEEP_AFTER = 32;

// On the home page he grows up as he goes down the life story: how he looks
// and how big he is beside each era.
const AGES: { outfit?: string; size: number }[] = [
	{ outfit: 'kid', size: 0.62 },
	{ outfit: 'teen', size: 0.82 },
	{ outfit: 'student', size: 0.94 },
	{ size: 1 },
	{ outfit: 'buff', size: 1.16 },
];
const INK_TIME = 1.15; // seconds to highlight one era
const MARKER = rect(-1, -1, 2.2, 5);
const CLIMB_FROM = 120; // px below the nav before he needs a rope
const GRAB = 0.55; // seconds to jump onto the rope
const REACH = 40; // px from his feet to his hands at full stretch

// Sat on a bench, feet just off the ground.
const SIT: Pose = pose({
	hy: 7.6,
	turn: 1,
	fl: [4.4, -5.9],
	fr: [6.8, -5.7],
	hl: [-5.6, -9.2],
	hr: [4.6, -7.6],
});

export function LittleMe() {
	const root = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const el = root.current;
		if (!el) return;
		const canvas = el.querySelector('canvas')!;
		const hit = el.querySelector<HTMLElement>('[data-hit]')!;
		const rope = el.querySelector<HTMLElement>('[data-rope]')!;
		const render = makeRenderer(canvas);
		canvas.style.imageRendering = 'pixelated';
		canvas.style.transformOrigin = `${OX * PX}px ${OY * PX}px`;
		const dpr = window.devicePixelRatio || 1;
		const snap = (x: number) => Math.round(x * dpr) / dpr;

		const spotOf = (t: Element | null) =>
			t?.matches('[data-me-spot]') ? t : t?.querySelector('[data-me-spot]') ?? t;
		const home = () => document.querySelector('[data-me-home]');

		const measure = (spot: Element): V => {
			const r = spot.getBoundingClientRect();
			const o = el.getBoundingClientRect();
			const max = (el.parentElement?.clientWidth ?? 9999) - ROOM;
			return [Math.min(r.right - o.left + GAP, max), r.bottom - o.top];
		};

		const draw = (
			p: Pose,
			at: V,
			look: V,
			props: Prop[],
			outfit?: string,
			size = 1
		) => {
			render(p, look, props, outfit);
			canvas.style.transform = `translate(${snap(at[0] - OX * PX)}px, ${snap(at[1] - OY * PX)}px) scale(${size})`;
			hit.style.display = 'block';
			hit.style.transform = `translate(${at[0] + (p.hx - 7) * PX}px, ${at[1] - 32 * PX}px)`;
		};

		let spot = home();
		if (!spot) return;
		let at = measure(spot);
		canvas.style.visibility = 'visible';

		// For anyone who has asked for less motion he just stands there.
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			const still = () => {
				const h = home();
				if (h) draw(STAND, measure(h), [0, 0], []);
			};
			still();
			window.addEventListener('resize', still);
			return () => window.removeEventListener('resize', still);
		}

		let hop: {
			from: V;
			to: Element;
			t: number;
			dur: number;
			high: number;
			then?: string;
		} | null = null;
		let act: { fn: Act; t: number } | null = null;
		let fade: { from: Pose; t: number } | null = null;
		let last: Pose = STAND;
		let pointer: V | null = null;
		let look: V = [0, 0];
		let active = performance.now();
		let sit = 0;
		let sleep = 0;
		let wave = 0.9; // seconds until the next wave; he says hello on arrival
		let waving = -1;
		let waved = 0;
		let frames = 0;
		let size = 1;
		// The era he is on his way to highlight, and the one he is highlighting.
		let due: HTMLElement | null = null;
		let ink: { era: HTMLElement; label: HTMLElement; t: number } | null = null;
		// Going back up to the nav from far below: a rope drops and he climbs it.
		let climb: { from: V; to: Element; t: number; then?: string } | null = null;

		const eraOf = (e: Element | null) =>
			e?.closest<HTMLElement>('[data-me-era]') ?? null;
		const lit = (label: HTMLElement) => {
			label.style.removeProperty('--ink');
			label.dataset.lit = '';
		};
		// Hovering an era brings him to it. The first time, he highlights it.
		const visit = (era: HTMLElement) => {
			const label = era.querySelector<HTMLElement>('.me-ink');
			const spots = era.querySelectorAll('[data-me-spot]');
			if (ink?.era === era || due === era) return;
			if (label && !('lit' in label.dataset)) {
				goTo(spots[0]);
				due = era;
			} else goTo(spots[spots.length - 1]);
		};

		const cut = () => {
			fade = { from: last, t: 0 };
		};
		const start = (name?: string) => {
			const make = name ? acts[name] : undefined;
			cut();
			act = make ? { fn: make(), t: 0 } : null;
		};
		const goTo = (target: Element | null, then?: string) => {
			const to = spotOf(target);
			if (!to) return;
			due = null;
			if (ink) {
				// Called away mid-stroke: he will come back and do it again.
				ink.label.style.removeProperty('--ink');
				ink = null;
			}
			active = performance.now();
			if (to === spot && !hop) {
				if (then) start(then);
				return;
			}
			const dest = measure(to);
			const dist = Math.hypot(dest[0] - at[0], dest[1] - at[1]);
			cut();
			act = null;
			climb = null;
			if (to === home() && at[1] - dest[1] > CLIMB_FROM) {
				hop = null;
				climb = { from: at, to, t: 0, then };
				return;
			}
			hop = {
				from: at,
				to,
				t: 0,
				dur: clamp(0.42 + dist / 1800, 0.45, 0.8),
				high: clamp(10 + dist * 0.06, 12, 46) / PX,
				then,
			};
		};

		const idle = (now: number, dt: number): { pose: Pose; props: Prop[] } => {
			const quiet = (now - active) / 1000;
			sit += ((quiet > SIT_AFTER ? 1 : 0) - sit) * Math.min(1, dt * 5);
			sleep += ((quiet > SLEEP_AFTER ? 1 : 0) - sleep) * Math.min(1, dt * 3);

			const breath = Math.sin(now / 520);
			const h = STAND.hy - 0.3 + 0.3 * breath;
			let p = pose({
				...crouch(h, 2),
				lean: 0.05 * look[0],
				hl: [-4.4, -9.4 + 0.3 * breath],
				hr: [4.4, -9.4 + 0.3 * breath],
			});

			// Says hello: once when the page loads, then whenever you come close.
			if (pointer && sit < 0.1 && now - waved > 25000) {
				const d = Math.hypot(
					pointer[0] - at[0],
					pointer[1] - (at[1] - SHOULDER * PX)
				);
				if (d < 60) wave = 0;
			}
			if (wave >= 0 && (wave -= dt) < 0 && sit < 0.1) {
				waving = 0;
				waved = now;
			}
			if (waving >= 0) {
				const k = ease.io(clamp(Math.min(waving / 0.2, (1.4 - waving) / 0.25)));
				p.hr = [
					lerp(p.hr[0], 6.6 + 1.8 * Math.sin(waving * 15), k),
					lerp(p.hr[1], 7, k),
				];
				waving += dt;
				if (waving > 1.4) waving = -1;
			}

			if (sit > 0.002) {
				// His legs swing, one after the other.
				const sw = now / 420;
				p = mix(
					p,
					{
						...SIT,
						fl: [4.4 + 1.3 * Math.sin(sw), -5.9 + 0.4 * Math.cos(sw)],
						fr: [6.8 + 1.3 * Math.sin(sw + 2.2), -5.7 + 0.4 * Math.cos(sw + 2.2)],
					},
					ease.io(sit)
				);
			}
			const props: Prop[] = sit > 0.5 ? [bench(0)] : [];
			if (sleep > 0.02) {
				const slow = Math.sin(now / 900);
				p = mix(
					p,
					{ ...p, lean: 0.16, head: [0.6, -1 + 0.4 * slow], gz: 0, eye: [0, -1] },
					sleep
				);
				const j = joints(p);
				for (let i = 0; i < 2; i++) {
					const ph = (now / 2600 + i / 2) % 1;
					props.push({
						text: 'z',
						x: j.head[0] + 7 + 5 * ph + Math.sin(ph * 6) * 0.8,
						y: j.head[1] + 3 + 9 * ph,
						o: Math.sin(Math.PI * ph) * sleep,
						size: 5,
						s: 0.8 + 0.6 * ph,
					});
				}
			}
			return { pose: p, props };
		};

		let raf = 0;
		let then = performance.now();
		const tick = (now: number) => {
			raf = requestAnimationFrame(tick);
			const dt = Math.min(0.05, (now - then) / 1000);
			then = now;

			// The line he was on has gone (a new page, say): go home.
			if (spot && !spot.isConnected && !hop) {
				const h = home();
				if (!h) return;
				if (Math.abs(measure(h)[1] - at[1]) > window.innerHeight * 1.5) {
					spot = h;
					at = measure(h);
					act = null;
				} else goTo(h);
			}

			let target: Pose;
			let props: Prop[] = [];
			let outfit: string | undefined;
			let beside: Element | null = spot;

			// He has arrived at the era he was called to: start highlighting.
			if (due && !hop && !act && !ink && !climb && spot && eraOf(spot) === due) {
				const label = due.querySelector<HTMLElement>('.me-ink');
				if (label) {
					ink = { era: due, label, t: 0 };
					cut();
				}
				due = null;
			}

			if (ink) {
				// Walks along the label dragging a highlighter behind him.
				ink.t += dt;
				beside = ink.era;
				const r = ink.label.getBoundingClientRect();
				const o = el.getBoundingClientRect();
				const u = clamp(ink.t / INK_TIME);
				at = [lerp(r.left - o.left + GAP, r.right - o.left + 14, u), r.bottom - o.top];
				const ph = ink.t * 15;
				const h = STAND.hy - 0.6;
				target = pose({
					hy: h + 0.4 * Math.abs(Math.sin(ph)),
					fl: [-0.8 + 3 * Math.sin(ph), -h + 2.5 * Math.max(0, Math.cos(ph))],
					fr: [0.8 - 3 * Math.sin(ph), -h + 2.5 * Math.max(0, -Math.cos(ph))],
					lean: 0.14,
					gz: 0,
					eye: [0.8, -0.2],
					hl: [-6.2, -9.6],
					hr: [4.6 + Math.sin(ph), -8.6],
				});
				const j = joints(target);
				props = [
					{ d: MARKER, x: j.hl[0] - 0.6, y: j.hl[1] + 0.5, r: 0.5, fill: ORANGE },
				];
				const tip = at[0] + (j.hl[0] - 2) * PX * size;
				const done = clamp((tip - (r.left - o.left)) / Math.max(1, r.width));
				ink.label.style.setProperty('--ink', `${(u >= 1 ? 1 : done) * 100}%`);
				if (u >= 1) {
					const era = ink.era;
					lit(ink.label);
					ink = null;
					const spots = era.querySelectorAll('[data-me-spot]');
					goTo(spots[spots.length - 1]);
				}
			} else if (climb) {
				climb.t += dt;
				const dest = climb.to.isConnected ? measure(climb.to) : climb.from;
				const low = climb.from[1] - 8; // where he catches the rope
				const high = dest[1] + REACH; // hands level with the line
				const pulls = Math.max(3, Math.round((low - high) / 34));
				// One steady rhythm all the way up, easing away from the bottom
				// and into the top. Between two and four seconds of it.
				const span = clamp(pulls / 3, 2, 4);
				const tau = clamp((climb.t - GRAB) / span);
				const c = pulls * (tau - (0.55 * Math.sin(2 * Math.PI * tau)) / (2 * Math.PI)); // pulls so far
				if (climb.t < GRAB) {
					// Jumps across to it as it drops.
					const u = climb.t / GRAB;
					at = [
						lerp(climb.from[0], dest[0], ease.io(u)),
						climb.from[1] - 8 * u - 14 * Math.sin(Math.PI * u),
					];
					target = pose({
						hy: STAND.hy,
						lean: clamp((dest[0] - climb.from[0]) / 300, -0.3, 0.3) * (1 - u),
						hl: [-1.6, 6 + 2 * u],
						hr: [1.6, 4 + 2 * u],
						fl: [-2, -9 + 2 * u],
						fr: [2, -8 + 2 * u],
						gz: 0,
						eye: [0, 1],
					});
				} else {
					// Hand over hand without ever stopping: as one arm pulls down
					// the other is already reaching, and each pull is a gentle
					// surge rather than a jerk. His knees come up in turn.
					const th = Math.PI * c; // one arm cycle is two pulls
					const surge = c - (0.5 * Math.sin(2 * Math.PI * c)) / (2 * Math.PI);
					const sway = Math.sin(th);
					at = [dest[0] + 1.8 * sway, lerp(low, high, Math.min(1, surge / pulls))];
					target = pose({
						hy: STAND.hy,
						lean: 0.07 * sway,
						head: [0.5 * sway, 0.3],
						hr: [1.5, 6.3 + 2.9 * Math.cos(th)],
						hl: [-1.5, 6.3 - 2.9 * Math.cos(th)],
						fl: [-2.4, -6.6 + 1.7 * Math.cos(th)],
						fr: [2.4, -6.6 - 1.7 * Math.cos(th)],
						gz: 0,
						eye: [0, 1],
					});
				}
				// The rope hangs from the line he is heading for.
				const drop = clamp(climb.t / (GRAB * 0.8));
				rope.style.display = 'block';
				rope.style.transform = `translate(${snap(dest[0] - 1)}px, ${snap(dest[1])}px)`;
				rope.style.height = `${Math.max(0, (climb.from[1] - dest[1] + 4) * drop)}px`;
				if (tau >= 1) {
					// At the top: swing up onto the line.
					const then = climb.then;
					const to = climb.to;
					climb = null;
					cut();
					hop = { from: at, to, t: 0, dur: 0.6, high: 9 / PX, then };
				}
			} else if (hop) {
				hop.t += dt;
				const u = clamp(hop.t / hop.dur);
				const dest = hop.to.isConnected ? measure(hop.to) : hop.from;
				const air = clamp((u - HOP_UP) / (HOP_DOWN - HOP_UP));
				if (air > 0.5) beside = hop.to;
				at = [lerp(hop.from[0], dest[0], air), lerp(hop.from[1], dest[1], air)];
				target = hopPose(u, dest[0] - hop.from[0]);
				target = { ...target, hy: target.hy + hop.high * 4 * air * (1 - air) };
				if (u >= 1) {
					spot = hop.to;
					const next = hop.then;
					hop = null;
					start(next);
				}
			} else {
				if (spot && ++frames % 20 === 0) at = measure(spot);
				if (act) {
					act.t += dt;
					const f = act.fn(act.t, dt);
					target = f.pose;
					props = f.props ?? [];
					outfit = f.outfit;
					if (f.done) start();
				} else {
					const i = idle(now, dt);
					target = i.pose;
					props = i.props;
				}
			}

			if (fade) {
				fade.t += dt;
				const k = clamp(fade.t / 0.18);
				const turns = Math.round((target.rot - fade.from.rot) / (Math.PI * 2));
				target = mix(
					{ ...fade.from, rot: fade.from.rot + turns * Math.PI * 2 },
					target,
					ease.io(k)
				);
				if (k >= 1) fade = null;
			}

			// He has sunglasses on, so looking at you means turning his head.
			let want: V = [0, 0];
			if (pointer) {
				const dx = pointer[0] - (at[0] + target.hx * PX);
				const dy =
					pointer[1] -
					(at[1] - (target.hy + SHOULDER - STAND.hy + NECK + HEAD) * PX);
				const d = Math.hypot(dx, dy) || 1;
				const k = Math.min(1, d / 50) / d;
				want = [dx * k, -dy * k];
			}
			const f = Math.min(1, dt * 10);
			look = [lerp(look[0], want[0], f), lerp(look[1], want[1], f)];

			// He is as old as the era he is beside.
			const era = eraOf(beside);
			const age = era ? AGES[Number(era.dataset.meEra)] : undefined;
			size += ((age?.size ?? 1) - size) * Math.min(1, dt * 9);

			if (!climb && rope.style.display !== 'none') {
				// Pulled back up once he lets go of it.
				const left = parseFloat(rope.style.height) - dt * 900;
				if (left > 0) rope.style.height = `${left}px`;
				else rope.style.display = 'none';
			}

			last = target;
			draw(target, at, look, props, outfit ?? age?.outfit, size);
		};
		raf = requestAnimationFrame(tick);

		const stir = () => {
			active = performance.now();
		};
		const move = (e: PointerEvent) => {
			pointer = [e.pageX, e.pageY];
			active = performance.now();
		};
		const gone = () => {
			pointer = null;
		};

		let over: Element | null = null;
		let timer = 0;
		const hover = (e: PointerEvent) => {
			const t =
				e.target instanceof Element ? e.target.closest('[data-me]') : null;
			if (t === over) return;
			over = t;
			window.clearTimeout(timer);
			if (!(t instanceof HTMLElement) || t.dataset.meOn === 'click') return;
			const name = t.dataset.me || undefined;
			// Something he performs gets him quickly; a plain line has to be
			// lingered on, so sweeping down the list doesn't set him off.
			const era = t.querySelector<HTMLElement>('[data-me-era]');
			const wait =
				e.pointerType === 'touch' ? 0 : name || era || t.matches('nav') ? 140 : 420;
			timer = window.setTimeout(() => {
				if (over !== t) return;
				if (era) visit(era);
				else goTo(t, name);
			}, wait);
		};
		const click = (e: MouseEvent) => {
			if (!(e.target instanceof Element)) return;
			if (hit.contains(e.target)) {
				if (!hop && !act) start('jump');
				return;
			}
			const t = e.target.closest<HTMLElement>('[data-me][data-me-on="click"]');
			if (t) goTo(t, t.dataset.me || undefined);
		};
		const resize = () => {
			if (spot && !hop) at = measure(spot);
		};
		const hidden = () => {
			cancelAnimationFrame(raf);
			if (!document.hidden) {
				then = performance.now();
				raf = requestAnimationFrame(tick);
			}
		};

		window.addEventListener('pointermove', move, { passive: true });
		window.addEventListener('scroll', stir, { passive: true });
		window.addEventListener('keydown', stir);
		window.addEventListener('pointerdown', stir);
		window.addEventListener('resize', resize);
		document.addEventListener('pointerover', hover);
		document.addEventListener('click', click);
		document.documentElement.addEventListener('pointerleave', gone);
		document.addEventListener('visibilitychange', hidden);
		return () => {
			cancelAnimationFrame(raf);
			window.clearTimeout(timer);
			window.removeEventListener('pointermove', move);
			window.removeEventListener('scroll', stir);
			window.removeEventListener('keydown', stir);
			window.removeEventListener('pointerdown', stir);
			window.removeEventListener('resize', resize);
			document.removeEventListener('pointerover', hover);
			document.removeEventListener('click', click);
			document.documentElement.removeEventListener('pointerleave', gone);
			document.removeEventListener('visibilitychange', hidden);
		};
	}, []);

	return (
		<div
			ref={root}
			aria-hidden="true"
			className="pointer-events-none absolute left-0 top-0 z-50 select-none">
			<div
				data-rope=""
				className="absolute left-0 top-0"
				style={{
					display: 'none',
					width: 3,
					background:
						'repeating-linear-gradient(#a8743c 0 3px, #7a5228 3px 4.5px)',
				}}
			/>
			<canvas className="absolute left-0 top-0" style={{ visibility: 'hidden' }} />
			<div
				data-hit=""
				className="pointer-events-auto absolute left-0 top-0 cursor-pointer"
				style={{ display: 'none', width: 14 * PX, height: 32 * PX }}
			/>
		</div>
	);
}
