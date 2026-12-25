// The blog's interactive parts: shadcn/ui (components/ui, copied from its registry) and our own diagrams on top. Built by hand, not on deploy:
//   cd scripts/blog/ui && npm ci && npm run build     -> public/blog/ui.js, ui.css and dist/ssr/server.js (build.mjs draws the first state with it)
import { fileURLToPath } from 'node:url';
import tailwind from '@tailwindcss/vite';
const at = p => fileURLToPath( new URL( p, import.meta.url ) );
export default ( { isSsrBuild } ) => ( {
	root: at( '.' ), plugins: [ tailwind() ], publicDir: false, define: { 'process.env.NODE_ENV': '"production"' },
	resolve: { alias: { cn: at( './lib/utils.ts' ) } }, oxc: { jsx: { runtime: 'automatic' } },
	ssr: { noExternal: true },
	build: isSsrBuild ? { ssr: at( './server.tsx' ), outDir: at( './dist/ssr' ), emptyOutDir: true, rollupOptions: { output: { entryFileNames: 'server.js' } } }
		: { outDir: at( '../../../public/blog' ), emptyOutDir: false, target: 'es2022', cssCodeSplit: false, rollupOptions: { input: at( './client.tsx' ), output: { entryFileNames: 'ui.js', assetFileNames: 'ui[extname]', inlineDynamicImports: true } } },
} );
