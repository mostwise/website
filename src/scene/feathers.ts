import {
	BufferGeometry,
	DoubleSide,
	Euler,
	Float32BufferAttribute,
	InstancedMesh,
	Matrix4,
	MeshStandardMaterial,
	Quaternion,
	Vector3,
} from "three";

// A few loose feathers that rock side to side as they fall, like the real thing:
// fastest through the bottom of each swing, nearly stalling at the ends.

interface Feather {
	alive: boolean;
	base: Vector3;
	pos: Vector3;
	t: number;
	swing: number;
	freq: number;
	fall: number;
	yaw: number;
	spin: number;
	seed: number;
	scale: number;
}

const MAX = 10;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

const _m = new Matrix4();
const _q = new Quaternion();
const _e = new Euler(0, 0, 0, "YZX");
const _s = new Vector3();
const _zero = new Matrix4().makeScale(0, 0, 0);

function featherGeometry(): BufferGeometry {
	const pos: number[] = [];
	const N = 8;
	const point = (u: number, side: number): [number, number, number] => {
		const x = -0.36 + u * 0.72;
		const bow = -0.08 * x * x;
		if (side === 0) return [x, bow + 0.008, 0];
		// Vane is wider on one side and sweeps toward the tip.
		const w = (side > 0 ? 0.08 : 0.052) * Math.sin(Math.PI * u) ** 0.75;
		return [x - 0.035 * Math.sin(Math.PI * u), bow, side * w];
	};
	for (let i = 0; i < N; i++) {
		const u0 = i / N;
		const u1 = (i + 1) / N;
		const s0 = point(u0, 0);
		const s1 = point(u1, 0);
		for (const side of [1, -1]) {
			const a0 = point(u0, side);
			const a1 = point(u1, side);
			pos.push(...s0, ...a0, ...a1, ...s0, ...a1, ...s1);
		}
	}
	const g = new BufferGeometry();
	g.setAttribute("position", new Float32BufferAttribute(pos, 3));
	g.computeVertexNormals();
	return g;
}

export class Feathers {
	readonly mesh: InstancedMesh;
	private items: Feather[] = [];
	private nextAmbient = rand(3, 6);

	constructor() {
		const material = new MeshStandardMaterial({
			color: 0xf2f5f2,
			roughness: 0.9,
			flatShading: true,
			side: DoubleSide,
		});
		this.mesh = new InstancedMesh(featherGeometry(), material, MAX);
		this.mesh.frustumCulled = false;
		for (let i = 0; i < MAX; i++) {
			this.items.push({
				alive: false,
				base: new Vector3(),
				pos: new Vector3(),
				t: 0,
				swing: 0,
				freq: 0,
				fall: 0,
				yaw: 0,
				spin: 0,
				seed: 0,
				scale: 1,
			});
			this.mesh.setMatrixAt(i, _zero);
		}
	}

	spawn(at: Vector3): void {
		const f = this.items.find((it) => !it.alive);
		if (!f) return;
		f.alive = true;
		f.base.copy(at);
		f.t = 0;
		f.swing = rand(0.35, 0.7);
		f.freq = rand(1.3, 2);
		f.fall = rand(0.45, 0.7);
		f.yaw = rand(0, Math.PI * 2);
		f.spin = rand(-0.25, 0.25);
		f.seed = rand(0, Math.PI * 2);
		f.scale = rand(0.8, 1.15);
	}

	update(dt: number, centerY: number, ambient: boolean): void {
		if (ambient) {
			this.nextAmbient -= dt;
			if (this.nextAmbient <= 0) {
				this.nextAmbient = rand(5, 10);
				this.spawn(_s.set(rand(-9, 9), centerY + 8.5, rand(-20, -9)));
			}
		}

		for (let i = 0; i < MAX; i++) {
			const f = this.items[i] as Feather;
			if (!f.alive) continue;
			f.t += dt;
			const w = f.t * f.freq + f.seed;
			const s = Math.sin(w);
			f.base.y -= f.fall * (0.45 + 0.85 * (1 - Math.abs(s))) * dt;
			const yaw = f.yaw + f.t * f.spin;
			// Swing along the feather's own long axis, tilting the leading end up at each extreme.
			f.pos.set(
				f.base.x + Math.cos(yaw) * s * f.swing,
				f.base.y + Math.abs(s) * 0.12,
				f.base.z - Math.sin(yaw) * s * f.swing,
			);
			_e.set(0, yaw, s * 0.55);
			_q.setFromEuler(_e);
			_s.setScalar(f.scale * Math.min(1, f.t / 0.5));
			_m.compose(f.pos, _q, _s);
			this.mesh.setMatrixAt(i, _m);

			if (f.base.y < centerY - 12) {
				f.alive = false;
				this.mesh.setMatrixAt(i, _zero);
			}
		}
		this.mesh.instanceMatrix.needsUpdate = true;
	}
}
