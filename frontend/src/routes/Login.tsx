import {Link, useNavigate} from 'react-router-dom';
import {useState} from 'react';
import {api} from '../api/client.ts';
import {useMutation} from '@tanstack/react-query';
import {useAuth} from '../hooks/useAuth.ts';
import {Eye, EyeOff} from 'lucide-react';
import Button from '../components/buttons/Button.tsx';
import BasicHeader from '../components/BasicHeader.tsx';
import {showToast, ToastSeverity} from '../services/toast.ts';
import {showRequestError} from '../services/requestErrors.ts';
import {getTimeZone} from '../services/pushSubscriptions.ts';

export default function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [passwordsDisplay, setPasswordsDisplay] = useState(false);
    const navigate = useNavigate();

    const {login} = useAuth();

    const registerMutation = useMutation({
        meta: {handlesErrors: true},
        mutationFn: (user: {email: string; password: string}) =>
            api('/login', {
                method: 'POST',
                body: JSON.stringify({...user, timeZone: getTimeZone()}),
            }),
        onSuccess: (data: {token: string}) => {
            login(data.token);
            navigate('/');
        },
        onError: (err) => {
            if (
                typeof err === 'object' &&
                err !== null &&
                'status' in err &&
                err.status === 401
            ) {
                showToast({
                    title: 'Échec de la connexion',
                    label: 'Adresse e-mail ou mot de passe incorrect.',
                    severity: ToastSeverity.Warning,
                });
            } else {
                showRequestError(err);
            }
        },
    });

    // on form submit
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        registerMutation.mutate({email, password});
    };

    return (
        <div>
            <BasicHeader />

            <form
                className={'flex flex-col gap-4 py-8'}
                onSubmit={handleSubmit}
            >
                <input
                    name={'email'}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Adresse e-mail"
                    autoComplete={'on'}
                    required={true}
                    className="h-14 w-full rounded-xl bg-zinc-100 px-4 text-lg focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:bg-zinc-800 dark:focus:ring-zinc-500"
                />
                <div className="relative">
                    <input
                        name={'password'}
                        type={passwordsDisplay ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Mot de passe"
                        required={true}
                        className="h-14 w-full rounded-xl bg-zinc-100 px-4 pr-16 text-lg focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:bg-zinc-800 dark:focus:ring-zinc-500"
                    />
                    <Button
                        className="absolute right-1 top-1/2 -translate-y-1/2"
                        icon={passwordsDisplay ? EyeOff : Eye}
                        iconOnly
                        label={
                            passwordsDisplay
                                ? 'Masquer le mot de passe'
                                : 'Afficher le mot de passe'
                        }
                        onClick={() => setPasswordsDisplay((v) => !v)}
                    />
                </div>

                <Button type="submit" variant="primary" label="Se connecter" />

                <Button label={"Pas encore de compte ? J'en crée un"} asChild>
                    <Link to="/register" />
                </Button>
            </form>
        </div>
    );
}
