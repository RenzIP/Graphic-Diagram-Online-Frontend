import path from 'node:path';

const projectRoot = path.resolve('.');

const nextConfig = {
	// Isolated output directory for the second dev server used by real-backend
	// e2e runs. Default stays .next, so normal builds are unchanged.
	distDir: process.env.NEXT_DIST_DIR || '.next',
	reactStrictMode: true,
	webpack(config) {
		config.resolve.alias = {
			...(config.resolve.alias || {}),
			'@': projectRoot
		};
		return config;
	},
	turbopack: {
		root: projectRoot,
		resolveAlias: {
			'@': projectRoot
		}
	}
};

export default nextConfig;
