import {
	Color,
	DirectionalLight,
	FogExp2,
	HalfFloatType,
	HemisphereLight,
	NeutralToneMapping,
	PerspectiveCamera,
	Ray,
	Scene,
	Vector2,
	WebGLRenderer,
	WebGLRenderTarget,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { Feathers } from "./feathers";
import { Flock, type FlockView } from "./flock";
import { GradeShader } from "./grade";
import { Motes } from "./motes";
import { Sky } from "./sky";

export interface StageOptions {
	lowPower: boolean;
	reducedMotion: boolean;
}

const DESCENT = 16; // world units the camera sinks over the full page
const INTRO_SECONDS = 2.6;

const easeOutCubic = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const damp = (from: number, to: number, rate: number, dt: number) =>
	from + (to - from) * (1 - Math.exp(-rate * dt));

export class Stage {
	readonly renderer: WebGLRenderer;
	private scene = new Scene();
	private camera = new PerspectiveCamera(40, 1, 0.1, 200);
	private composer: EffectComposer;
	private grade: ShaderPass;
	private bloom: UnrealBloomPass | null = null;
	private sky = new Sky();
	private flock: Flock;
	private feathers = new Feathers();
	private motes: Motes;

	private pointerNdc = new Vector2();
	private pointerSmooth = new Vector2();
	private pointerActive = false;
	private ray = new Ray();
	private scroll = 0;
	private velocity = 0;
	private time = 0;
	private introStart = -1;
	private columnPx = 704;
	private view: FlockView = {
		position: this.camera.position,
		tanHalfFov: 1,
		aspect: 1,
		column: 0.5,
	};
	private readonly opts: StageOptions;

	constructor(canvas: HTMLCanvasElement, opts: StageOptions) {
		this.opts = opts;
		this.renderer = new WebGLRenderer({
			canvas,
			antialias: false,
			powerPreference: "high-performance",
			alpha: false,
		});
		this.renderer.toneMapping = NeutralToneMapping;
		this.renderer.toneMappingExposure = 1.05;
		this.renderer.setPixelRatio(this.pixelRatio());

		const fogColor = new Color("#0a1a13");
		this.scene.fog = new FogExp2(fogColor, 0.021);
		this.scene.background = fogColor;

		// Sky light from above, a warm key, and a soft fill from behind the camera so
		// doves seen from below still read as white instead of going to silhouette.
		this.scene.add(new HemisphereLight("#d8efe0", "#3a5a49", 1.5));
		const sun = new DirectionalLight("#fff8ea", 2.2);
		sun.position.set(0.4, 1, 0.35);
		const fill = new DirectionalLight("#d4ecdc", 0.9);
		fill.position.set(-0.2, -0.45, 1);
		this.scene.add(sun, fill);

		this.flock = new Flock(opts.lowPower ? 26 : 46);
		this.motes = new Motes(
			opts.lowPower ? 260 : 620,
			this.renderer.getPixelRatio(),
		);
		this.scene.add(
			this.sky.mesh,
			this.flock.mesh,
			this.feathers.mesh,
			this.motes.points,
		);

		const target = new WebGLRenderTarget(1, 1, {
			type: HalfFloatType,
			samples: opts.lowPower ? 0 : 4,
		});
		this.composer = new EffectComposer(this.renderer, target);
		this.composer.addPass(new RenderPass(this.scene, this.camera));
		if (!opts.lowPower) {
			this.bloom = new UnrealBloomPass(new Vector2(256, 256), 0.2, 0.55, 0.86);
			this.composer.addPass(this.bloom);
		}
		this.composer.addPass(new OutputPass());
		this.grade = new ShaderPass(GradeShader);
		this.composer.addPass(this.grade);

		this.resize();
		this.placeCamera(0);
	}

	private pixelRatio(): number {
		return Math.min(
			window.devicePixelRatio || 1,
			this.opts.lowPower ? 1.5 : 1.75,
		);
	}

	/** Compile every program and draw one frame so the reveal doesn't hitch. */
	async warm(onStep: (fraction: number) => void): Promise<void> {
		await this.renderer.compileAsync(this.scene, this.camera);
		onStep(0.6);
		await new Promise(requestAnimationFrame);
		this.update(1 / 60);
		this.composer.render(1 / 60);
		onStep(1);
	}

	resize(): void {
		const w = window.innerWidth;
		const h = window.innerHeight;
		const pr = this.pixelRatio();
		this.renderer.setPixelRatio(pr);
		this.renderer.setSize(w, h, false);
		this.composer.setPixelRatio(pr);
		this.composer.setSize(w, h);
		this.camera.aspect = w / h;
		// Keep the flock framed on tall phone screens by widening the vertical FOV a bit.
		this.camera.fov = w < h ? 52 : 40;
		this.camera.updateProjectionMatrix();
		this.view.tanHalfFov = Math.tan((this.camera.fov * Math.PI) / 360);
		this.view.aspect = this.camera.aspect;
		this.view.column = Math.min(1, this.columnPx / w);
		this.grade.uniforms.uResolution.value.set(w * pr, h * pr);
		this.motes.setPixelRatio(pr);
	}

	/** Width in CSS pixels of the centered text column the flock should keep clear of. */
	setColumn(px: number): void {
		this.columnPx = px;
		this.view.column = Math.min(1, px / window.innerWidth);
	}

	setScroll(progress: number, velocity: number): void {
		this.scroll = progress;
		this.velocity = velocity;
	}

	setPointer(clientX: number, clientY: number): void {
		this.pointerNdc.set(
			(clientX / window.innerWidth) * 2 - 1,
			-(clientY / window.innerHeight) * 2 + 1,
		);
		this.pointerActive = true;
	}

	clearPointer(): void {
		this.pointerActive = false;
	}

	/** A click on open sky: scare nearby birds and maybe shake a feather loose. */
	scatter(clientX: number, clientY: number): void {
		const ndc = new Vector2(
			(clientX / window.innerWidth) * 2 - 1,
			-(clientY / window.innerHeight) * 2 + 1,
		);
		const ray = this.rayFrom(ndc, new Ray());
		const hit = this.flock.scatter(ray);
		if (hit && Math.random() < 0.7) this.feathers.spawn(hit);
	}

	/** The intro: doves burst up from below the frame while the camera settles in. */
	release(): void {
		this.introStart = this.time;
		this.flock.release(this.camera.position.y);
	}

	update(dt: number): void {
		this.time += dt;
		const t = this.time;
		let intro =
			this.introStart < 0
				? 0
				: easeOutCubic((t - this.introStart) / INTRO_SECONDS);
		if (this.opts.reducedMotion) intro = 1;
		this.placeCamera(dt, intro);

		const cam = this.camera.position;
		const pointerRay =
			this.pointerActive && !this.opts.reducedMotion
				? this.rayFrom(this.pointerNdc, this.ray)
				: null;

		this.flock.update(dt, t, {
			view: this.view,
			pointerRay,
			timeScale: this.opts.reducedMotion ? 0.5 : 1,
		});
		this.feathers.update(dt, cam.y, true);
		this.motes.update(t, cam);
		this.sky.update(t, this.scroll, this.camera.aspect, this.pointerSmooth);
		this.grade.uniforms.uTime.value = t;
	}

	render(dt: number): void {
		this.update(dt);
		this.composer.render(dt);
	}

	/** Draw the current state without advancing it (used while paused). */
	still(): void {
		this.composer.render(0);
	}

	private placeCamera(dt: number, intro = 1): void {
		const cam = this.camera;
		const k = this.opts.reducedMotion ? 0.3 : 1;
		this.pointerSmooth.x = damp(
			this.pointerSmooth.x,
			this.pointerActive ? this.pointerNdc.x : 0,
			2.5,
			dt,
		);
		this.pointerSmooth.y = damp(
			this.pointerSmooth.y,
			this.pointerActive ? this.pointerNdc.y : 0,
			2.5,
			dt,
		);

		// Dolly in from a step back during the intro.
		const z = 5 * (1 - intro);
		cam.position.set(
			this.pointerSmooth.x * 0.8 * k,
			-this.scroll * DESCENT + this.pointerSmooth.y * 0.4 * k,
			z,
		);
		const tilt = Math.max(-0.05, Math.min(0.05, this.velocity * -0.0012)) * k;
		cam.rotation.set(
			0.07 + this.pointerSmooth.y * 0.025 * k + tilt,
			-this.pointerSmooth.x * 0.04 * k,
			0,
		);
		cam.updateMatrixWorld();
	}

	private rayFrom(ndc: Vector2, out: Ray): Ray {
		out.origin.setFromMatrixPosition(this.camera.matrixWorld);
		out.direction
			.set(ndc.x, ndc.y, 0.5)
			.unproject(this.camera)
			.sub(out.origin)
			.normalize();
		return out;
	}

	dispose(): void {
		this.renderer.dispose();
	}
}

export function webglAvailable(): boolean {
	try {
		const c = document.createElement("canvas");
		return !!c.getContext("webgl2");
	} catch {
		return false;
	}
}
