import {Link, useNavigate} from "react-router-dom";
import {useState} from "react";
import {api} from "../api/client.ts";
import {useMutation} from "@tanstack/react-query";
import {useAuth} from "../hooks/useAuth.ts";
import {Eye, EyeOff} from "lucide-react";
import Button from "../components/buttons/Button.tsx";
import BasicHeader from "../components/BasicHeader.tsx";


export default function Register() {

    const [email, setEmail] = useState('');
    const [password1, setPassword1] = useState('');
    const [password2, setPassword2] = useState('');
    const [passwordsDisplay1, setPasswordsDisplay1] = useState(false);
    const [passwordsDisplay2, setPasswordsDisplay2] = useState(false);
    const navigate = useNavigate();

    const {login} = useAuth();

    const registerMutation = useMutation({
        mutationFn: (user: { email: string; password: string }) =>
            api('/register',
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
            alert(err?.message || "Échec de l'inscription");
        },
    });

// on form submit
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        registerMutation.mutate({email, password: password1});
    };

    return (

        <div>
            <BasicHeader/>

            <form className={'flex flex-col gap-4 p-8'} onSubmit={handleSubmit}>
                <input name={'email'} value={email} onChange={e => setEmail(e.target.value)} placeholder="Adresse e-mail" autoComplete={'on'} required={true}
                       className="h-14 w-full rounded-xl bg-zinc-100 px-4 text-lg focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:bg-zinc-800 dark:focus:ring-zinc-500"/>

                <div className="relative">
                    <input name={'password'} type={passwordsDisplay1 ? 'text' : 'password'} value={password1}
                           onChange={e => setPassword1(e.target.value)} placeholder="Mot de passe" required={true}
                           className="h-14 w-full rounded-xl bg-zinc-100 px-4 pr-16 text-lg focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:bg-zinc-800 dark:focus:ring-zinc-500"/>
                    <Button className="absolute right-1 top-1/2 -translate-y-1/2"
                            icon={passwordsDisplay1 ? EyeOff : Eye} iconOnly
                            label={passwordsDisplay1 ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                            onClick={() => setPasswordsDisplay1(v => !v)}/>
                </div>

                <div className="relative">
                    <input name={'confirm'} type={passwordsDisplay2 ? 'text' : 'password'} value={password2}
                           onChange={e => setPassword2(e.target.value)} placeholder="Confirmer le mot de passe" required={true}
                           className="h-14 w-full rounded-xl bg-zinc-100 px-4 pr-16 text-lg focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:bg-zinc-800 dark:focus:ring-zinc-500"/>
                    <Button className="absolute right-1 top-1/2 -translate-y-1/2"
                            icon={passwordsDisplay2 ? EyeOff : Eye} iconOnly
                            label={passwordsDisplay2 ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                            onClick={() => setPasswordsDisplay2(v => !v)}/>
                </div>

                <Button type="submit" variant="primary" label="Créer un compte"/>


<Button label={"Déjà un compte ? Je me connecte"}  asChild>
                    <Link to="/login"/>
                </Button>
            </form>

        </div>
    )
}