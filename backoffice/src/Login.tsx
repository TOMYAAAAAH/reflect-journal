import {useState} from 'react';
import type {FormEvent} from 'react';
import {InvalidCredentialsError, login} from './services/auth';

export default function Login({
    initialError,
    onAuthenticated,
}: {
    initialError: string;
    onAuthenticated: () => void;
}) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState(initialError);
    const [pending, setPending] = useState(false);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError('');
        setPending(true);
        try {
            await login(email, password);
            onAuthenticated();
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
