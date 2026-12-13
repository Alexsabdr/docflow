/** Demo mode runs the whole office in the browser: used for the GitHub Pages build. */
export const isDemo = import.meta.env.VITE_DEMO === 'true';

export const apiBase = import.meta.env.VITE_API_BASE ?? '/api';
