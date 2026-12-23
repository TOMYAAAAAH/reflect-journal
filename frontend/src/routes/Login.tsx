import {Link, useNavigate} from "react-router-dom";
import {useState} from "react";
import {api} from "../api/client.ts";
import {useMutation} from "@tanstack/react-query";
import {useAuth} from "../hooks/useAuth.ts";
import {Eye, EyeOff} from "lucide-react";

export default function Login() {

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [passwordsDisplay, setPasswordsDisplay] = useState(false);
    const navigate = useNavigate();

    const {login} = useAuth();

    const registerMutation = useMutation({
        mutationFn: (user: { email: string; password: string }) =>
            api('/login',
                {
                    method: 'POST',
                    body: JSON.stringify(user),
                }
            ),
        onSuccess: (data: { token: string }) => {
            login(data.token);
            navigate("/");
        },
        onError: (err) => {
            alert(err?.message || 'Registration failed');
        },
    });

// on form submit
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        registerMutation.mutate({email, password});
    };

    return (

        <div>

            <form className={'flex flex-col gap-4 p-8'} onSubmit={handleSubmit}>
                <input name={'email'} value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" autoComplete={'on'} required={true}/>
                <input name={'password'} type={passwordsDisplay ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)}
                       placeholder="Password" required={true}/>
                <button type="button" aria-label={passwordsDisplay ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                        onClick={() => setPasswordsDisplay(v => !v)}>
                    {passwordsDisplay ? <EyeOff aria-hidden="true"/> : <Eye aria-hidden="true"/>}
                </button>

                <button type="submit">Se connecter</button>

            </form>

            <Link to="/register">Pas encore de compte ? J'en crée un</Link>
        </div>
    )
}