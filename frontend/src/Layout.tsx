import {Outlet, useNavigate} from "react-router-dom";
import {useAuth} from "./hooks/useAuth.ts";
import {useEffect} from "react";
import {Link2, LoaderCircle} from "lucide-react";

export default function Layout() {

    const navigate = useNavigate();
    useEffect(() => {
        if (!localStorage.getItem('visited')) {
            console.log('welcome');
            navigate('/welcome');
            window.localStorage.setItem('visited', 'true');
        }
    }, [navigate]);

    const {isAuthenticated, isLoading} = useAuth()

    return (
        <div className={"bg-background text-text w-full min-h-dvh md:w-xl"}>
            <main className={"px-4 pt-16 h-auto min-h-dvh"}>
                <Outlet/>
            </main>

            <Link2 aria-hidden="true" className={'absolute left-0 top-0 ' + `${isAuthenticated ? 'text-green-500' : 'text-red-500'}`} />
            <LoaderCircle aria-hidden="true" className={'absolute left-6 top-0 ' + `${isLoading ? 'text-green-500' : 'text-red-500'} ${isLoading ? 'animate-spin' : ''}`} />

        </div>
    );
}