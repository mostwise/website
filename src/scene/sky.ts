import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from "three";

// Full-screen backdrop drawn behind everything: a dim sky with one soft light source,
// slow mist, and faint rays. Scrolling sinks the light out of frame, as if descending.

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
	vUv = position.xy * 0.5 + 0.5;
	gl_Position = vec4(position.xy, 0.9999, 1.0);
}
`;

const fragmentShader = /* glsl */ `
uniform float uTime;
uniform float uScroll;
uniform float uAspect;
uniform vec2 uPointer;
uniform vec3 uTop;
uniform vec3 uBottom;
uniform vec3 uGlow;
uniform vec3 uMist;
varying vec2 vUv;

float hash(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}

float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
		mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
		u.y
	);
}

float fbm(vec2 p) {
	float v = 0.0;
	float a = 0.5;
	for (int i = 0; i < 4; i++) {
		v += a * noise(p);
		p = p * 2.03 + vec2(17.1, 9.2);
		a *= 0.5;
	}
	return v;
}

void main() {
	vec2 uv = vUv;
	float s = uScroll;

	float h = uv.y - s * 0.55;
	vec3 col = mix(uBottom, uTop, smoothstep(-0.35, 1.05, h));

	// Light source above the top edge, drifting slightly with the pointer.
	vec2 lp = vec2(0.5 + uPointer.x * 0.03, 1.12 + s * 0.9 - uPointer.y * 0.02);
	vec2 d = uv - lp;
	d.x *= uAspect;
	float r = length(d);
	col += uGlow * exp(-r * 2.4) * 0.9;

	// Rays fanning down from the light.
	float ang = atan(d.x, -d.y);
	float rays = fbm(vec2(ang * 7.0, uTime * 0.04));
	rays = smoothstep(0.45, 0.85, rays) * smoothstep(1.5, 0.1, r);
	col += uGlow * rays * 0.22;

	// Mist, sliding up as the page scrolls.
	vec2 mp = vec2(uv.x * uAspect, uv.y) * 1.6 + vec2(uTime * 0.012, s * 2.2);
	float mist = fbm(mp + fbm(mp * 0.7 + uTime * 0.02));
	col += uMist * smoothstep(0.35, 0.85, mist) * 0.55;

	gl_FragColor = vec4(col, 1.0);
}
`;

export class Sky {
	readonly mesh: Mesh;
	private material: ShaderMaterial;

	constructor() {
		this.material = new ShaderMaterial({
			vertexShader,
			fragmentShader,
			uniforms: {
				uTime: { value: 0 },
				uScroll: { value: 0 },
				uAspect: { value: 1 },
				uPointer: { value: new Vector2() },
				uTop: { value: new Color("#1b3d2d") },
				uBottom: { value: new Color("#030806") },
				uGlow: { value: new Color("#5c9a76") },
				uMist: { value: new Color("#1f4433") },
			},
			depthTest: false,
			depthWrite: false,
		});
		this.mesh = new Mesh(new PlaneGeometry(2, 2), this.material);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = -1;
	}

	update(time: number, scroll: number, aspect: number, pointer: Vector2): void {
		const u = this.material.uniforms;
		u.uTime.value = time;
		u.uScroll.value = scroll;
		u.uAspect.value = aspect;
		u.uPointer.value.copy(pointer);
	}
}
