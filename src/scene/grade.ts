import { Color, Vector2 } from "three";

// Final pass, in display space (after tone mapping and sRGB conversion).
// Maps luminance onto a green ramp so everything in frame shares one tint,
// then adds a vignette and fine grain (which also hides banding in the dark sky).

const srgb = (hex: string) => new Color().setStyle(hex, "srgb-linear");

export const GradeShader = {
	name: "GradeShader",
	uniforms: {
		tDiffuse: { value: null },
		uTime: { value: 0 },
		uResolution: { value: new Vector2(1, 1) },
		uAmount: { value: 0.84 },
		// Picked in sRGB to sit with --bg and --ink in styles.css. "srgb-linear" stops
		// three from converting them, because this pass already works on display values.
		uShadow: { value: srgb("#030a07") },
		uMid: { value: srgb("#2d5e45") },
		uHigh: { value: srgb("#e6f7ea") },
	},
	vertexShader: /* glsl */ `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,
	fragmentShader: /* glsl */ `
uniform sampler2D tDiffuse;
uniform float uTime;
uniform vec2 uResolution;
uniform float uAmount;
uniform vec3 uShadow;
uniform vec3 uMid;
uniform vec3 uHigh;
varying vec2 vUv;

float hash(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * 0.1031);
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}

void main() {
	vec3 c = texture2D(tDiffuse, vUv).rgb;
	float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
	vec3 ramp = mix(uShadow, uMid, smoothstep(0.0, 0.42, l));
	ramp = mix(ramp, uHigh, smoothstep(0.38, 0.95, l));
	c = mix(c, ramp, uAmount);

	vec2 q = vUv - 0.5;
	q.x *= uResolution.x / uResolution.y;
	c *= mix(0.62, 1.0, smoothstep(1.0, 0.3, length(q)));

	float n = hash(vUv * uResolution + fract(uTime * 7.13) * 431.0) - 0.5;
	c += n * 0.03;

	gl_FragColor = vec4(c, 1.0);
}
`,
};
