import {
	Color,
	InstancedBufferAttribute,
	InstancedMesh,
	Matrix4,
	Quaternion,
	type Ray,
	Vector3,
} from "three";
import { createDoveGeometry, createDoveMaterial } from "./dove";

interface Bird {
	p: Vector3;
	v: Vector3;
	steer: Vector3;
	q: Quaternion;
	bank: number;
	scale: number;
	group: number;
	/** Each bird aims at its own point near the group target, which keeps the flock loose. */
	offset: Vector3;
	cruise: number;
	phase: number;
	amp: number;
	lift: number;
	rate: number;
	rateJitter: number;
	flapping: boolean;
	modeTimer: number;
	startle: number;
}

export interface FlockView {
	position: Vector3;
	tanHalfFov: number;
	aspect: number;
	/** Half-width of the text column as a fraction of half the viewport width. */
	column: number;
}

export interface FlockInput {
	/** The flock's box follows the camera as the page scrolls. */
	view: FlockView;
	pointerRay: Ray | null;
	timeScale: number;
}

const NEIGHBOUR_R = 7;
const SEPARATION_R = 2.8;
const MIN_SPEED = 3.2;
const MAX_SPEED = 8;
const MAX_FORCE = 9;
const MAX_LIMIT_FORCE = 22;
const BOX = { x: 24, y: 12, zNear: -15, zFar: -62 };

const UP = new Vector3(0, 1, 0);
const rand = (a: number, b: number) => a + Math.random() * (b - a);

// Scratch objects, reused every frame.
const _sep = new Vector3();
const _ali = new Vector3();
const _coh = new Vector3();
const _d = new Vector3();
const _f = new Vector3();
const _x = new Vector3();
const _y = new Vector3();
const _m = new Matrix4();
const _q = new Quaternion();
const _bankQ = new Quaternion();
const _s = new Vector3();
const _closest = new Vector3();
const _limits = new Vector3();

export class Flock {
	readonly mesh: InstancedMesh;
	private birds: Bird[] = [];
	private flap: InstancedBufferAttribute;
	private targets = [new Vector3(), new Vector3()];

	constructor(count: number) {
		const geometry = createDoveGeometry();
		this.flap = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
		geometry.setAttribute("aFlap", this.flap);

		this.mesh = new InstancedMesh(geometry, createDoveMaterial(), count);
		this.mesh.frustumCulled = false;

		const tint = new Color();
		for (let i = 0; i < count; i++) {
			this.birds.push({
				p: new Vector3(rand(-18, 18), rand(-8, 8), rand(-55, -16)),
				v: new Vector3(rand(-1, 1), rand(-0.2, 0.2), rand(-1, 1))
					.normalize()
					.multiplyScalar(5),
				steer: new Vector3(),
				q: new Quaternion(),
				bank: 0,
				scale: rand(0.75, 1.1),
				group: i % 2,
				offset: new Vector3(rand(-5, 5), rand(-3, 3), rand(-6, 6)),
				cruise: rand(4.6, 6.4),
				phase: rand(0, Math.PI * 2),
				amp: 0.6,
				lift: 0.15,
				rate: 12,
				rateJitter: rand(0.88, 1.12),
				flapping: Math.random() > 0.4,
				modeTimer: rand(0, 3),
				startle: 0,
			});
			// Mostly white, a few slightly grey.
			const g = Math.random() < 0.2 ? rand(0.72, 0.85) : rand(0.94, 1);
			this.mesh.setColorAt(i, tint.setRGB(g, g, g));
		}
		this.write();
	}

	/** Start every bird just below the frame, climbing hard and fanning outward. */
	release(centerY: number): void {
		for (const b of this.birds) {
			const x = rand(-6, 6);
			b.p.set(x, centerY - rand(8, 15), rand(-24, -11));
			b.v.set(x * 0.35 + rand(-1.2, 1.2), rand(5.5, 8.5), rand(-5, -1.5));
			b.startle = rand(1.6, 2.8);
			b.flapping = true;
			b.amp = 1;
			b.q.setFromRotationMatrix(this.basis(b, 0));
		}
	}

	/** Push birds near a ray (a click) away from it. Returns the position of the closest one hit. */
	scatter(ray: Ray): Vector3 | null {
		let closest: Bird | null = null;
		let best = Number.POSITIVE_INFINITY;
		for (const b of this.birds) {
			const t = _d.subVectors(b.p, ray.origin).dot(ray.direction);
			if (t <= 0) continue;
			_closest.copy(ray.direction).multiplyScalar(t).add(ray.origin);
			_d.subVectors(b.p, _closest);
			const dist = _d.length();
			const radius = 0.2 * t + 2;
			if (dist > radius) continue;
			const push = (1 - dist / radius) * 9 + 2;
			_d.normalize().multiplyScalar(push);
			b.v.add(_d).addScaledVector(UP, push * 0.4);
			b.startle = Math.max(b.startle, rand(1.2, 2));
			if (dist < best) {
				best = dist;
				closest = b;
			}
		}
		return closest ? closest.p.clone() : null;
	}

	update(dt: number, time: number, input: FlockInput): void {
		dt *= input.timeScale;
		const { view } = input;
		const centerY = view.position.y;
		const zMid = (BOX.zNear + BOX.zFar) / 2;

		// Two wandering targets that dwell on opposite sides of the text column and
		// trade places every minute or two, so the groups cross behind it now and then.
		const t = time * input.timeScale;
		for (let k = 0; k < this.targets.length; k++) {
			this.targets[k]?.set(
				Math.cos(t * 0.03 + k * Math.PI) * 15 + Math.sin(t * 0.13 + k) * 3,
				centerY + 1 + Math.sin(t * 0.093 + k * 1.3) * 5,
				zMid + 4 + Math.sin(t * 0.051 + k * 2.7) * 12,
			);
		}

		const birds = this.birds;
		for (const b of birds) {
			_sep.set(0, 0, 0);
			_ali.set(0, 0, 0);
			_coh.set(0, 0, 0);
			let n = 0;
			for (const o of birds) {
				if (o === b) continue;
				_d.subVectors(o.p, b.p);
				const d2 = _d.lengthSq();
				if (d2 > NEIGHBOUR_R * NEIGHBOUR_R) continue;
				_ali.add(o.v);
				_coh.add(o.p);
				n++;
				if (d2 < SEPARATION_R * SEPARATION_R && d2 > 1e-4) {
					_sep.addScaledVector(_d, -1 / d2);
				}
			}

			const steer = b.steer.set(0, 0, 0);
			steer.addScaledVector(_sep, 7);
			if (n > 0) {
				_ali.divideScalar(n).sub(b.v);
				_coh.divideScalar(n).sub(b.p);
				steer.addScaledVector(_ali, 0.55).addScaledVector(_coh, 0.2);
			}

			const target = this.targets[b.group] as Vector3;
			_d.addVectors(target, b.offset).sub(b.p);
			steer.addScaledVector(_d.normalize(), 1.6);
			if (steer.length() > MAX_FORCE) steer.setLength(MAX_FORCE);

			// Constraints get their own budget so flocking urges can't drown them out:
			// soft walls around the view, the text column, and the cursor.
			const limits = _limits.set(0, 0, 0);
			limits.x += wall(b.p.x, -BOX.x, BOX.x, 6);
			limits.y += wall(b.p.y, centerY - BOX.y, centerY + BOX.y, 4) * 1.4;
			limits.z += wall(b.p.z, BOX.zFar, BOX.zNear, 6);
			this.keepClear(b, view, limits);
			if (input.pointerRay) this.avoid(b, input.pointerRay, limits);
			if (limits.length() > MAX_LIMIT_FORCE) limits.setLength(MAX_LIMIT_FORCE);

			steer.add(limits);
			b.v.addScaledVector(steer, dt);

			// Hold a cruising speed; flapping adds a little thrust, gliding sinks.
			let speed = b.v.length();
			const want = b.startle > 0 ? MAX_SPEED : b.cruise;
			b.v.multiplyScalar(1 + ((want - speed) / speed) * Math.min(1, dt * 0.8));
			if (!b.flapping) b.v.y -= 0.7 * dt;
			speed = b.v.length();
			if (speed > MAX_SPEED) b.v.multiplyScalar(MAX_SPEED / speed);
			else if (speed < MIN_SPEED) b.v.multiplyScalar(MIN_SPEED / speed);
			// Keep pitch believable.
			speed = b.v.length();
			const maxVy = speed * 0.62;
			if (Math.abs(b.v.y) > maxVy) b.v.y = Math.sign(b.v.y) * maxVy;

			b.p.addScaledVector(b.v, dt);
			this.wings(b, dt);
			this.orient(b, dt);
		}

		this.write();
	}

	/**
	 * Doves close enough to read as big shapes steer out of the text column's screen
	 * footprint and back into the distance. Far ones are small and fogged, so they may pass.
	 */
	private keepClear(b: Bird, view: FlockView, steer: Vector3): void {
		const depth = view.position.z - b.p.z;
		if (depth <= 0.5) return;
		// Full strength up close, easing off with distance; distant birds still get a nudge.
		const near = 1 - 0.7 * smoothstep(30, 62, depth);
		const halfH = depth * view.tanHalfFov;
		const sy = (b.p.y - view.position.y) / halfH;
		if (Math.abs(sy) > 1.15) return;

		// When the column is most of the screen (phones) there is no "outside": just go deeper.
		if (view.column > 0.8) {
			steer.z -= near * 7;
			return;
		}
		const sx = (b.p.x - view.position.x) / (halfH * view.aspect);
		const edge = view.column + 0.12;
		const ax = Math.abs(sx);
		if (ax >= edge) return;
		const k = (1 - ax / edge) * near;
		steer.x += (sx < 0 ? -1 : 1) * k * 14;
		steer.z -= k * 6;
	}

	private avoid(b: Bird, ray: Ray, steer: Vector3): void {
		const t = _d.subVectors(b.p, ray.origin).dot(ray.direction);
		if (t <= 0) return;
		_closest.copy(ray.direction).multiplyScalar(t).add(ray.origin);
		_d.subVectors(b.p, _closest);
		const dist = _d.length();
		const radius = 0.09 * t + 1.2;
		if (dist >= radius) return;
		const k = 1 - dist / radius;
		steer.addScaledVector(_d.normalize(), k * k * 40);
		b.startle = Math.max(b.startle, 0.35);
	}

	private wings(b: Bird, dt: number): void {
		b.startle = Math.max(0, b.startle - dt);
		b.modeTimer -= dt;
		if (b.modeTimer <= 0) {
			b.flapping = !b.flapping;
			b.modeTimer = b.flapping ? rand(1.4, 3.6) : rand(0.9, 2.4);
		}
		const speed = b.v.length();
		const climb = b.v.y / speed;
		let flap = b.flapping || climb > 0.22 || speed < MIN_SPEED * 1.2;
		if (climb < -0.3) flap = false;
		if (b.startle > 0) flap = true;

		const targetAmp = flap ? (b.startle > 0 ? 1.05 : 0.82) : 0.05;
		const targetLift = flap ? 0.18 : 0.1;
		const targetRate = (b.startle > 0 ? 19 : 12.5) * b.rateJitter;
		const k = 1 - Math.exp(-dt * 5);
		b.amp += (targetAmp - b.amp) * k;
		b.lift += (targetLift - b.lift) * k;
		b.rate += (targetRate - b.rate) * k;
		b.phase = (b.phase + b.rate * dt) % (Math.PI * 2);
	}

	private basis(b: Bird, bank: number): Matrix4 {
		_f.copy(b.v).normalize();
		_x.crossVectors(UP, _f).normalize();
		_y.crossVectors(_f, _x);
		if (bank !== 0) {
			_bankQ.setFromAxisAngle(_f, bank);
			_x.applyQuaternion(_bankQ);
			_y.applyQuaternion(_bankQ);
		}
		return _m.makeBasis(_x, _y, _f);
	}

	private orient(b: Bird, dt: number): void {
		// Bank into turns: model +x is the bird's left, so a pull to the left rolls left-wing-down.
		_f.copy(b.v).normalize();
		_x.crossVectors(UP, _f).normalize();
		const lateral = b.steer.dot(_x);
		const targetBank = Math.max(-0.85, Math.min(0.85, -lateral * 0.09));
		b.bank += (targetBank - b.bank) * (1 - Math.exp(-dt * 3));
		_q.setFromRotationMatrix(this.basis(b, b.bank));
		b.q.slerp(_q, 1 - Math.exp(-dt * 7));
	}

	private write(): void {
		const arr = this.flap.array as Float32Array;
		for (let i = 0; i < this.birds.length; i++) {
			const b = this.birds[i] as Bird;
			_s.setScalar(b.scale);
			_m.compose(b.p, b.q, _s);
			this.mesh.setMatrixAt(i, _m);
			arr[i * 3] = b.phase;
			arr[i * 3 + 1] = b.amp;
			arr[i * 3 + 2] = b.lift;
		}
		this.mesh.instanceMatrix.needsUpdate = true;
		this.flap.needsUpdate = true;
	}
}

function smoothstep(a: number, b: number, x: number): number {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
}

/** Steering away from the edges of [min, max], ramping up over `margin`. */
function wall(v: number, min: number, max: number, margin: number): number {
	if (v < min + margin) return ((min + margin - v) / margin) * 4;
	if (v > max - margin) return -((v - (max - margin)) / margin) * 4;
	return 0;
}
