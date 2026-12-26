import {
	BufferGeometry,
	DoubleSide,
	Float32BufferAttribute,
	MeshStandardMaterial,
} from "three";

// Model space: the dove faces +z, wings run along x, y is up. Body length is about 1.45 units.
// Each wing bends at two joints (shoulder, wrist); the vertex shader does the flapping.

type V3 = [number, number, number];

const SHOULDER_X = 0.07;
const SHOULDER_Y = 0.06;
const WRIST_X = 0.52;

const BODY = 0;
const WING = 1;
const TAIL = 2;

const WHITE: V3 = [0.96, 0.97, 0.96];
const PRIMARY: V3 = [0.78, 0.82, 0.8];
const BEAK: V3 = [0.46, 0.4, 0.4];

// [z, centre y, half-width, half-height], tail to beak.
const RINGS: [number, number, number, number][] = [
	[-0.44, 0.035, 0.03, 0.022],
	[-0.32, 0.03, 0.07, 0.058],
	[-0.15, 0.015, 0.11, 0.098],
	[0.03, 0.0, 0.128, 0.122],
	[0.19, 0.022, 0.112, 0.112],
	[0.31, 0.07, 0.078, 0.082],
	[0.4, 0.112, 0.07, 0.07],
	[0.47, 0.122, 0.068, 0.064],
	[0.53, 0.112, 0.044, 0.044],
	[0.575, 0.098, 0.017, 0.017],
];
const RING_SEGMENTS = 8;

// Spanwise stations for the right wing: leading-edge z, trailing-edge x/z.
const STATIONS = [
	{ x: 0.07, lead: 0.17, tx: 0.07, trail: -0.15 },
	{ x: 0.28, lead: 0.25, tx: 0.28, trail: -0.29 },
	{ x: WRIST_X, lead: 0.22, tx: WRIST_X, trail: -0.35 },
	{ x: 0.76, lead: 0.12, tx: 0.74, trail: -0.41 },
	{ x: 0.95, lead: 0.0, tx: 0.92, trail: -0.34 },
];
// Notches between primaries make the "fingers" on the trailing edge.
const NOTCHES: (readonly [number, number] | null)[] = [
	null,
	null,
	[0.64, -0.3],
	[0.86, -0.28],
];
const TIP = [1.12, -0.16] as const;
const TIP_NOTCH = [1.03, -0.22] as const;

const smoothstep = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};

const mix = (a: V3, b: V3, t: number): V3 => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
];

export function createDoveGeometry(): BufferGeometry {
	const position: number[] = [];
	const color: number[] = [];
	const part: number[] = [];

	const colorOf = (v: V3, p: number): V3 => {
		if (p === WING)
			return mix(WHITE, PRIMARY, smoothstep(0.7, 1.12, Math.abs(v[0])));
		if (p === BODY && v[2] > 0.565) return BEAK;
		return WHITE;
	};

	const tri = (a: V3, b: V3, c: V3, p: number) => {
		for (const v of [a, b, c]) {
			position.push(v[0], v[1], v[2]);
			color.push(...colorOf(v, p));
			part.push(p);
		}
	};

	// Body: lofted rings, alternate rings rotated half a segment for triangular facets.
	const rings = RINGS.map(([z, y, rx, ry], i) =>
		Array.from({ length: RING_SEGMENTS }, (_, j): V3 => {
			const a = ((j + (i % 2) * 0.5) / RING_SEGMENTS) * Math.PI * 2;
			return [rx * Math.cos(a), y + ry * Math.sin(a), z];
		}),
	);
	for (let i = 0; i < rings.length - 1; i++) {
		const A = rings[i];
		const B = rings[i + 1];
		for (let j = 0; j < RING_SEGMENTS; j++) {
			// B vertex that sits angularly between A[j] and A[j+1].
			const k = (i % 2 === 0 ? j : j + 1) % RING_SEGMENTS;
			const j1 = (j + 1) % RING_SEGMENTS;
			const k1 = (k + 1) % RING_SEGMENTS;
			tri(A[j], B[k], A[j1], BODY);
			tri(A[j1], B[k], B[k1], BODY);
		}
	}
	const first = rings[0];
	const lastRing = rings[rings.length - 1];
	const tailCap: V3 = [0, 0.035, -0.47];
	const beakTip: V3 = [0, 0.086, 0.645];
	for (let j = 0; j < RING_SEGMENTS; j++) {
		const j1 = (j + 1) % RING_SEGMENTS;
		tri(tailCap, first[j], first[j1], BODY);
		tri(beakTip, lastRing[j1], lastRing[j], BODY);
	}

	// Wings, mirrored. Each station has a leading, cambered middle, and trailing point.
	for (const s of [1, -1]) {
		const L = STATIONS.map((st): V3 => [s * st.x, SHOULDER_Y, st.lead]);
		const M = STATIONS.map((st, i): V3 => {
			const camber = 0.032 - i * 0.004;
			return [
				s * st.x,
				SHOULDER_Y + camber,
				st.lead - (st.lead - st.trail) * 0.32,
			];
		});
		const T = STATIONS.map((st): V3 => [s * st.tx, SHOULDER_Y, st.trail]);

		for (let i = 0; i < STATIONS.length - 1; i++) {
			const [l0, l1] = [L[i], L[i + 1]];
			const [m0, m1] = [M[i], M[i + 1]];
			const [t0, t1] = [T[i], T[i + 1]];
			tri(l0, l1, m1, WING);
			tri(l0, m1, m0, WING);
			const notch = NOTCHES[i];
			if (notch) {
				const n: V3 = [s * notch[0], SHOULDER_Y, notch[1]];
				tri(m0, m1, n, WING);
				tri(m0, n, t0, WING);
				tri(m1, t1, n, WING);
			} else {
				tri(m0, m1, t1, WING);
				tri(m0, t1, t0, WING);
			}
		}
		const last = STATIONS.length - 1;
		const tip: V3 = [s * TIP[0], SHOULDER_Y, TIP[1]];
		const tipNotch: V3 = [s * TIP_NOTCH[0], SHOULDER_Y, TIP_NOTCH[1]];
		tri(L[last], tip, M[last], WING);
		tri(M[last], tip, tipNotch, WING);
		tri(M[last], tipNotch, T[last], WING);
	}

	// Tail: a shallow fan with a raised centre feather.
	const tailRoot: V3 = [0, 0.05, -0.34];
	const fan: V3[] = [
		[-0.05, 0.04, -0.4],
		[-0.15, 0.055, -0.72],
		[-0.075, 0.065, -0.79],
		[0, 0.078, -0.81],
		[0.075, 0.065, -0.79],
		[0.15, 0.055, -0.72],
		[0.05, 0.04, -0.4],
	];
	for (let i = 0; i < fan.length - 1; i++) {
		tri(tailRoot, fan[i], fan[i + 1], TAIL);
	}

	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
	geometry.setAttribute("color", new Float32BufferAttribute(color, 3));
	geometry.setAttribute("aPart", new Float32BufferAttribute(part, 1));
	geometry.computeVertexNormals();
	return geometry;
}

const vertexHeader = /* glsl */ `
attribute float aPart;
attribute vec3 aFlap; // phase, amplitude, resting lift (radians)
mat2 doveRot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
`;

const vertexFlap = /* glsl */ `
vec3 transformed = vec3(position);
float flapS = sin(aFlap.x);
if (aPart > 0.5 && aPart < 1.5) {
	float side = sign(transformed.x);
	float ax = abs(transformed.x);
	float shoulder = aFlap.z + aFlap.y * flapS;
	// The outer wing lags the inner one, so the tip whips through each stroke.
	float wrist = aFlap.z * 0.5 + aFlap.y * 0.65 * sin(aFlap.x - 0.85);
	vec2 q = vec2(ax - ${SHOULDER_X.toFixed(3)}, transformed.y - ${SHOULDER_Y.toFixed(3)});
	if (ax > ${WRIST_X.toFixed(3)}) {
		vec2 r = doveRot(wrist) * vec2(ax - ${WRIST_X.toFixed(3)}, q.y);
		q = vec2(${(WRIST_X - SHOULDER_X).toFixed(3)}, 0.0) + r;
	}
	q = doveRot(shoulder) * q;
	transformed.x = side * (${SHOULDER_X.toFixed(3)} + q.x);
	transformed.y = ${SHOULDER_Y.toFixed(3)} + q.y;
	transformed.z += aFlap.y * 0.1 * cos(aFlap.x) * smoothstep(${SHOULDER_X.toFixed(3)}, 1.1, ax);
} else if (aPart > 1.5) {
	float back = max(0.0, -0.36 - transformed.z);
	transformed.y += back * (aFlap.y * 0.12 * sin(aFlap.x + 1.4) + 0.05);
}
// The body rises a little on each downstroke.
transformed.y -= aFlap.y * 0.035 * flapS;
`;

export function createDoveMaterial(): MeshStandardMaterial {
	const material = new MeshStandardMaterial({
		color: 0xffffff,
		roughness: 0.78,
		metalness: 0,
		flatShading: true,
		vertexColors: true,
		side: DoubleSide,
	});
	material.onBeforeCompile = (shader) => {
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", `#include <common>\n${vertexHeader}`)
			.replace("#include <begin_vertex>", vertexFlap);
	};
	material.customProgramCacheKey = () => "dove";
	return material;
}
