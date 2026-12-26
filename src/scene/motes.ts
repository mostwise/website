import {
	AdditiveBlending,
	BufferGeometry,
	Color,
	Float32BufferAttribute,
	Points,
	ShaderMaterial,
	Vector3,
} from "three";

// Dust in the light. The field wraps around the camera, so it never runs out as the page scrolls.

const BOX = new Vector3(64, 44, 60);

const vertexShader = /* glsl */ `
uniform float uTime;
uniform vec3 uCenter;
uniform float uPixelRatio;
uniform float uSize;
attribute vec3 aSeed;
varying float vAlpha;

void main() {
	vec3 box = vec3(${BOX.x.toFixed(1)}, ${BOX.y.toFixed(1)}, ${BOX.z.toFixed(1)});
	vec3 p = position + vec3(
		sin(uTime * 0.11 + aSeed.x * 6.283) * 1.6,
		uTime * (0.18 + aSeed.y * 0.3),
		cos(uTime * 0.09 + aSeed.z * 6.283) * 1.6
	);
	vec3 world = uCenter + mod(p - uCenter + box * 0.5, box) - box * 0.5;
	vec4 mv = viewMatrix * vec4(world, 1.0);
	gl_Position = projectionMatrix * mv;

	float depth = -mv.z;
	gl_PointSize = uSize * (0.35 + aSeed.x) * uPixelRatio * (30.0 / max(depth, 1.0));
	float twinkle = 0.55 + 0.45 * sin(uTime * (0.7 + aSeed.y * 1.6) + aSeed.z * 40.0);
	vAlpha = twinkle * smoothstep(62.0, 18.0, depth) * smoothstep(1.5, 5.0, depth);
}
`;

const fragmentShader = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;

void main() {
	float d = length(gl_PointCoord - 0.5);
	float a = smoothstep(0.5, 0.0, d);
	gl_FragColor = vec4(uColor * a * a * vAlpha, 1.0);
}
`;

export class Motes {
	readonly points: Points;
	private material: ShaderMaterial;

	constructor(count: number, pixelRatio: number) {
		const position = new Float32Array(count * 3);
		const seed = new Float32Array(count * 3);
		for (let i = 0; i < count; i++) {
			position[i * 3] = (Math.random() - 0.5) * BOX.x;
			position[i * 3 + 1] = (Math.random() - 0.5) * BOX.y;
			position[i * 3 + 2] = (Math.random() - 0.5) * BOX.z;
			seed[i * 3] = Math.random();
			seed[i * 3 + 1] = Math.random();
			seed[i * 3 + 2] = Math.random();
		}
		const geometry = new BufferGeometry();
		geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
		geometry.setAttribute("aSeed", new Float32BufferAttribute(seed, 3));

		this.material = new ShaderMaterial({
			vertexShader,
			fragmentShader,
			uniforms: {
				uTime: { value: 0 },
				uCenter: { value: new Vector3() },
				uPixelRatio: { value: pixelRatio },
				uSize: { value: 5 },
				uColor: { value: new Color("#cdeed6").multiplyScalar(0.55) },
			},
			transparent: true,
			depthWrite: false,
			blending: AdditiveBlending,
		});
		this.points = new Points(geometry, this.material);
		this.points.frustumCulled = false;
	}

	update(time: number, cameraPos: Vector3): void {
		const u = this.material.uniforms;
		u.uTime.value = time;
		u.uCenter.value.set(
			cameraPos.x,
			cameraPos.y,
			cameraPos.z - BOX.z * 0.5 + 2,
		);
	}

	setPixelRatio(pr: number): void {
		this.material.uniforms.uPixelRatio.value = pr;
	}
}
