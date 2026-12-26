import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const contentSecurityPolicy = [
    "default-src 'none'",
    "base-uri 'self'",
    "connect-src 'self' https://api.journal.tomalmarcha.fr",
    "form-action 'self'",
    "frame-src 'none'",
    "object-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    'upgrade-insecure-requests',
].join('; ');

export default defineConfig({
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
    ],
});
