import {Link, useNavigate} from 'react-router-dom';
import {useState} from 'react';
import {api} from '../api/client.ts';
import {useMutation} from '@tanstack/react-query';
import {useAuth} from '../hooks/useAuth.ts';
import {Check, CircleDashed, Eye, EyeOff} from 'lucide-react';
import Button from '../components/buttons/Button.tsx';
import BasicHeader from '../components/BasicHeader.tsx';
import {isValidEmail} from '../services/email.ts';
import {getPasswordRules} from '../services/password.ts';
import {showToast, ToastSeverity} from '../services/toast.ts';
import {showRequestError} from '../services/requestErrors.ts';
import {getTimeZone} from '../services/pushSubscriptions.ts';

export default function Register() {
    const [email, setEmail] = useState('');
    const [password1, setPassword1] = useState('');
    const [password2, setPassword2] = useState('');
    const [passwordsDisplay1, setPasswordsDisplay1] = useState(false);
    const [passwordsDisplay2, setPasswordsDisplay2] = useState(false);
    const navigate = useNavigate();
    const emailValid = isValidEmail(email);
    const passwordRules = getPasswordRules(password1);
    const passwordsMatch = password2.length > 0 && password1 === password2;
    const canRegister =
        emailValid &&
        passwordRules.every((rule) => !rule.required || rule.verified) &&
        passwordsMatch;

    const {login} = useAuth();

    const registerMutation = useMutation({
        meta: {handlesErrors: true},
        mutationFn: (user: {email: string; password: string}) =>
            api('/register', {
                method: 'POST',
                body: JSON.stringify({...user, timeZone: getTimeZone()}),
            }),
        onSuccess: (data: {token: string; user: {id: number}}) => {
            login(data.token, data.user.id);
            navigate('/welcome');
        },
        onError: (err) => {
            if (
                typeof err === 'object' &&
                err !== null &&
                'status' in err &&
                err.status === 409
            ) {
                showToast({
                    title: 'Compte existant',
                    label: 'Un compte existe déjà avec cette adresse e-mail.',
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
        if (!canRegister) {
            showToast({
                title: 'Conditions non remplies',
                label: 'Toutes les conditions ne sont pas remplies.',
                severity: ToastSeverity.Info,
            });
            return;
        }
        registerMutation.mutate({email, password: password1});
    };

    return (
        <div>
            <BasicHeader />

            <form
                className={'flex flex-col gap-4 py-8'}
                onSubmit={handleSubmit}
                noValidate
            >
                <div>
                    <input
                        name={'email'}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Adresse e-mail"
                        autoComplete={'email'}
                        required={true}
                        aria-label="Adresse e-mail"
                        aria-describedby="email-rule"
                        className="h-14 w-full rounded-xl bg-zinc-100 px-4 text-lg focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:bg-zinc-800 dark:focus:ring-zinc-500"
                    />
                    <p
                        id="email-rule"
                        className={`mt-2 flex items-center gap-2 text-sm ${emailValid ? 'text-green-700 dark:text-green-400' : 'text-zinc-600 dark:text-zinc-400'}`}
                    >
                        {emailValid ? (
                            <Check
                                aria-hidden="true"
                                className="size-4 shrink-0"
                            />
                        ) : (
                            <CircleDashed
                                aria-hidden="true"
                                className="size-4 shrink-0"
                            />
                        )}
                        Adresse e-mail valide
                        <span className="sr-only">
                            {' '}
                            : {emailValid ? 'oui' : 'non'}
                        </span>
                    </p>
                </div>

                <div>
                    <div className="relative">
                        <input
                            name={'password'}
                            type={passwordsDisplay1 ? 'text' : 'password'}
                            value={password1}
                            onChange={(e) => setPassword1(e.target.value)}
                            placeholder="Mot de passe"
                            required={true}
                            aria-label="Mot de passe"
                            aria-describedby="password-rules"
                            autoComplete="new-password"
                            className="h-14 w-full rounded-xl bg-zinc-100 px-4 pr-16 text-lg focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:bg-zinc-800 dark:focus:ring-zinc-500"
                        />
                        <Button
                            className="absolute right-1 top-1/2 -translate-y-1/2"
                            icon={passwordsDisplay1 ? EyeOff : Eye}
                            iconOnly
                            label={
                                passwordsDisplay1
                                    ? 'Masquer le mot de passe'
                                    : 'Afficher le mot de passe'
                            }
                            onClick={() => setPasswordsDisplay1((v) => !v)}
                        />
                    </div>
                    <ul id="password-rules" className="mt-2 space-y-1 text-sm">
                        {passwordRules.map((rule) => (
                            <li
                                key={rule.label}
                                className={`flex items-center gap-2 ${rule.verified ? 'text-green-700 dark:text-green-400' : 'text-zinc-600 dark:text-zinc-400'}`}
                            >
                                {rule.verified ? (
                                    <Check
                                        aria-hidden="true"
                                        className="size-4 shrink-0"
                                    />
                                ) : (
                                    <CircleDashed
                                        aria-hidden="true"
                                        className="size-4 shrink-0"
                                    />
                                )}
                                <span>
                                    {rule.label}
                                    {rule.required && ' (obligatoire)'}
                                    <span className="sr-only">
                                        {' '}
                                        :{' '}
                                        {rule.verified
                                            ? 'respecté'
                                            : 'non respecté'}
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>

                <div>
                    <div className="relative">
                        <input
                            name={'confirm'}
                            type={passwordsDisplay2 ? 'text' : 'password'}
                            value={password2}
                            onChange={(e) => setPassword2(e.target.value)}
                            placeholder="Confirmer le mot de passe"
                            required={true}
                            aria-label="Confirmer le mot de passe"
                            aria-describedby="password-match"
                            autoComplete="new-password"
                            className="h-14 w-full rounded-xl bg-zinc-100 px-4 pr-16 text-lg focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:bg-zinc-800 dark:focus:ring-zinc-500"
                        />
                        <Button
                            className="absolute right-1 top-1/2 -translate-y-1/2"
                            icon={passwordsDisplay2 ? EyeOff : Eye}
                            iconOnly
                            label={
                                passwordsDisplay2
                                    ? 'Masquer le mot de passe'
                                    : 'Afficher le mot de passe'
                            }
                            onClick={() => setPasswordsDisplay2((v) => !v)}
                        />
                    </div>
                    <p
                        id="password-match"
                        className={`mt-2 flex items-center gap-2 text-sm ${passwordsMatch ? 'text-green-700 dark:text-green-400' : 'text-zinc-600 dark:text-zinc-400'}`}
                    >
                        {passwordsMatch ? (
                            <Check
                                aria-hidden="true"
                                className="size-4 shrink-0"
                            />
                        ) : (
                            <CircleDashed
                                aria-hidden="true"
                                className="size-4 shrink-0"
                            />
                        )}
                        Les mots de passe correspondent
                        <span className="sr-only">
                            {' '}
                            : {passwordsMatch ? 'oui' : 'non'}
                        </span>
                    </p>
                </div>

                <Button
                    type="submit"
                    variant="primary"
                    label="Créer un compte"
                    disabled={registerMutation.isPending}
                    className="disabled:cursor-not-allowed disabled:opacity-50"
                />

                <Button label={'Déjà un compte ? Je me connecte'} asChild>
                    <Link to="/login" />
                </Button>
            </form>
        </div>
    );
}
