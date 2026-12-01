import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative asset URLs keep the app working on GitHub Pages under
// /self-love-gym/ and also when the repository is served from a project path.
export default defineConfig({ base: './', plugins: [react()] });
