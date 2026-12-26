import {useCallback, useState} from 'react';
import type {FormEvent} from 'react';
import {
    clearSession,
    getSession,
    InvalidCredentialsError,
    login,
} from './services/auth';
import AnswersByDate from './AnswersByDate';
import './style.css';

export default function App() {
    const [initialSession] = useState(() => {
        try {
            return {authenticated: getSession(), error: ''};
        } catch {
            return {
                authenticated: false,
                error: 'Le stockage de session est indisponible.',
            };
        }
    });
    const [authenticated, setAuthenticated] = useState(
        initialSession.authenticated,
    );
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState(initialSession.error);
    const [pending, setPending] = useState(false);
    const [page, setPage] = useState<'home' | 'answers' | 'answers-time'>(
        'answers',
    );

    const handleSessionExpired = useCallback(() => {
        try {
            clearSession();
            setError(
                'Votre session a expiré ou votre accès a été révoqué. Veuillez vous reconnecter.',
            );
        } catch {
            setError('Le stockage de session est indisponible.');
        }
        setPage('answers');
        setAuthenticated(false);
    }, []);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError('');
        setPending(true);
        try {
            await login(email, password);
            setAuthenticated(true);
        } catch (error) {
            setError(
                error instanceof InvalidCredentialsError
                    ? 'Adresse e-mail ou mot de passe incorrect, ou accès administrateur refusé.'
                    : 'La connexion a échoué. Veuillez réessayer.',
            );
        } finally {
            setPending(false);
        }
    }

    if (authenticated)
        return (
            <div className="min-h-screen md:flex">
                <nav
                    aria-label="Navigation principale"
                    className="border-b border-zinc-300 bg-zinc-100 p-3 md:min-h-screen md:w-56 md:shrink-0 md:border-r md:border-b-0"
                >
                    <div className="flex gap-2 md:flex-col">
                        {(
                            [
                                ['home', 'Accueil'],
                                ['answers', 'Réponses par date'],
                                ['answers-time', 'Réponses par heure'],
                            ] as const
                        ).map(([value, label]) => (
                            <button
                                key={value}
                                type="button"
                                aria-current={
                                    page === value ? 'page' : undefined
                                }
                                className={`cursor-pointer rounded-md px-4 py-3 text-left ${
                                    page === value
                                        ? 'bg-white font-semibold shadow-sm'
                                        : 'hover:bg-zinc-200'
                                }`}
                                onClick={() => setPage(value)}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </nav>
                <div className="min-w-0 flex-1">
                    {page === 'answers' || page === 'answers-time' ? (
                        <AnswersByDate
                            key={page}
                            mode={page === 'answers' ? 'date' : 'time'}
                            onSessionExpired={handleSessionExpired}
                        />
                    ) : (
                        <main className="mx-auto my-12 max-w-5xl px-6">
                            <h1 className="text-3xl font-bold">Hello world</h1>
                        </main>
                    )}
                </div>
            </div>
        );

    return (
        <main className="mx-auto my-12 max-w-sm px-6">
            <h1 className="my-5 text-3xl font-bold">
                Connexion administrateur
            </h1>
            <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
                <label htmlFor="email">Adresse e-mail</label>
                <input
                    id="email"
                    className="border border-zinc-500 bg-white p-3"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                />
                <label htmlFor="password">Mot de passe</label>
                <input
                    id="password"
                    className="border border-zinc-500 bg-white p-3"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                />
                {error && (
                    <p role="alert" className="text-red-800">
                        {error}
                    </p>
                )}
                <button
                    className="cursor-pointer border border-zinc-500 bg-zinc-100 p-3 disabled:cursor-wait"
                    type="submit"
                    disabled={pending}
                >
                    {pending ? 'Connexion…' : 'Se connecter'}
                </button>
            </form>
        </main>
    );
}
