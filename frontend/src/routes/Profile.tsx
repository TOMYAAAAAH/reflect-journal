import {useUser} from '../hooks/useUser.ts';
import ThemeSelector from '../components/buttons/ThemeSelector.tsx';
import {useAuth} from '../hooks/useAuth.ts';
import {useNavigate} from 'react-router-dom';
import {Check, LogOut} from 'lucide-react';
import Button from '../components/buttons/Button.tsx';
import BasicHeader from '../components/BasicHeader.tsx';
import NotificationPermission from '../components/NotificationPermission.tsx';

const accountDateFormatter = new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'long',
});

export default function Profile() {
    const {data, isLoading} = useUser();
    const {logout, isAuthenticated, isLoading: isAuthLoading} = useAuth();
    const navigate = useNavigate();

    const disconnect = () => {
        logout();
        navigate('/');
    };

    function formatCreatedAt(input: string | undefined) {
        if (!input) return '';
        return accountDateFormatter.format(new Date(input));
    }

    return (
        <>
            <BasicHeader />
            {isAuthenticated && !isAuthLoading && (
                <p className={'text-center text-green-500 mt-6'}>
                    Vous êtes connecté{' '}
                    <Check aria-hidden="true" className="inline" />
                </p>
            )}

            <h2 className={'text-3xl mb-3 mt-6'}>Préférences</h2>

            <div className={'flex items-center justify-between w-full'}>
                <p>Apparence</p>
                <ThemeSelector />
            </div>

            <div className={'flex items-center justify-between w-full'}>
                <p>Notifications</p>
            </div>
            {isAuthenticated && <NotificationPermission />}

            <h2 className={'text-3xl mb-3 mt-6'}>App</h2>
            {/*<Button asChild label="Revoir la bienvenue" variant="quiet"><Link to="/welcome"/></Button>*/}

            <div className="flex items-center justify-between w-full">
                <span>Version</span>
                <span>1.1</span>
            </div>

            {isAuthenticated && !isLoading && (
                <>
                    <h2 className={'text-3xl mb-3 mt-6'}>Compte</h2>
                    <div className="flex items-center justify-between w-full">
                        <span>Email</span>
                        <span>{data?.user?.email}</span>
                    </div>

                    {/*<div className="flex items-center justify-between w-full">*/}
                    {/*    <span>Pseudo</span>*/}
                    {/*    <span>{data?.user?.name}</span>*/}
                    {/*</div>*/}

                    <hr className={'border-border my-2'} />

                    <div className="flex items-center justify-between w-full">
                        <span>Création du compte</span>
                        <span>{formatCreatedAt(data?.user?.createdAt)}</span>
                    </div>

                    <hr className={'border-border my-2'} />

                    <Button
                        className={'w-full'}
                        label="Me déconnecter"
                        variant="dangerQuiet"
                        onClick={disconnect}
                        icon={LogOut}
                    />
                </>
            )}
        </>
    );
}
