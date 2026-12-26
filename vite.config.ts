import { defineConfig } from "vite";

export default defineConfig({
	build: {
		target: "es2022",
		chunkSizeWarningLimit: 600,
		// three.js is most of the bundle; split it so app changes don't bust its cache.
		rolldownOptions: {
			output: {
				codeSplitting: {
					groups: [{ name: "three", test: /node_modules[/\\]three/ }],
				},
			},
		},
	},
});
