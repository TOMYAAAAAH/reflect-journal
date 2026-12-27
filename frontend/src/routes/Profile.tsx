import {useUser} from '../hooks/useUser.ts';
import ThemeSelector from '../components/buttons/ThemeSelector.tsx';
import {useAuth} from '../hooks/useAuth.ts';
import {Link, useNavigate} from 'react-router-dom';
import {Check, LogOut} from 'lucide-react';
import Button from '../components/buttons/Button.tsx';
import BasicHeader from '../components/BasicHeader.tsx';
import {usePushNotifications} from '../hooks/usePushNotifications.ts';
import {useState} from 'react';
import {showToast, ToastSeverity} from '../services/toast.ts';

const accountDateFormatter = new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'long',
});

export default function Profile() {
    const {data, isLoading} = useUser();
    const {logout, isAuthenticated, isLoading: isAuthLoading} = useAuth();
    const navigate = useNavigate();
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [notificationVersion, setNotificationVersion] = useState(0);
    const {status: notificationStatus} = usePushNotifications(
        isAuthenticated,
        notificationVersion,
    );

    const disconnect = async () => {
        setIsLoggingOut(true);
        try {
            await logout();
            navigate('/');
        } catch {
            setNotificationVersion((version) => version + 1);
            showToast({
                title: 'Déconnexion impossible',
                label: 'Impossible de supprimer les notifications de cet appareil. Vérifiez votre connexion et réessayez.',
                severity: ToastSeverity.Warning,
            });
        } finally {
            setIsLoggingOut(false);
        }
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

            {isAuthenticated && (
                <Button
                    asChild
                    variant="quiet"
                    className="w-full mt-3"
                    label={`Notifications : ${notificationStatus === 'loading' ? '…' : notificationStatus === 'error' ? 'indisponible' : notificationStatus === 'enabled' ? 'on' : 'off'}`}
                >
                    <Link to="/notifications" />
                </Button>
            )}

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
                        disabled={isLoggingOut}
                        icon={LogOut}
                    />
                </>
            )}
        </>
    );
}
