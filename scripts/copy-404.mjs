// GitHub Pages has no server-side routing: opening /desk directly would give a 404.
// Pages serves 404.html for unknown paths, so we make 404.html a copy of the app.
import { copyFileSync } from 'node:fs';
copyFileSync('dist/index.html', 'dist/404.html');
console.log('Copied dist/index.html to dist/404.html for GitHub Pages routing.');
