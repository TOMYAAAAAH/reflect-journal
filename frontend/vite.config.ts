import {sentryVitePlugin} from '@sentry/bundler-plugins/vite';
import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const contentSecurityPolicy = [
    "default-src 'none'",
    "base-uri 'self'",
    "connect-src 'self' https://api.journal.tomalmarcha.fr https://o4512656270491648.ingest.de.sentry.io",
    "font-src 'self'",
    "form-action 'self'",
    "frame-src 'none'",
    "img-src 'self'",
    "object-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "style-src-attr 'unsafe-inline'",
    "worker-src 'self'",
    'upgrade-insecure-requests',
].join('; ');

export default defineConfig({
    build: {
        sourcemap: 'hidden',
    },
    plugins: [
        react(),
        tailwindcss(),
        {
            name: 'production-content-security-policy',
            apply: 'build',
            transformIndexHtml: {
                order: 'pre',
                handler: () => [
                    {
                        tag: 'meta',
                        attrs: {
                            'http-equiv': 'Content-Security-Policy',
                            content: contentSecurityPolicy,
                        },
                        injectTo: 'head-prepend',
                    },
                ],
            },
        },
        sentryVitePlugin({
            org: 'tom-mm',
            project: 'journal-frontend',
            authToken: process.env.SENTRY_AUTH_TOKEN,
        }),
    ],
});
