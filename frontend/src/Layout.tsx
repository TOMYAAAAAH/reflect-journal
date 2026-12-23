import {Link, Outlet, useMatch, useNavigate} from "react-router-dom";
import BackButton from "./components/BackButton.tsx";
import Button from "./components/buttons/Button.tsx";
import Footer from "./components/Footer.tsx";
import {useAuth} from "./hooks/useAuth.ts";
import {useEffect} from "react";
import {Link2, LoaderCircle, Settings} from "lucide-react";

export default function Layout() {

    const navigate = useNavigate();
    useEffect(() => {
        if (!localStorage.getItem('visited')) {
            console.log('welcom');
            navigate('/welcome');
            window.localStorage.setItem('visited', 'true');
        }
    }, [navigate]);

    const isIndex = !!useMatch("/");
    const isDay = !!useMatch("/day/:month/:day");

    const isRegister = !!useMatch("/register");
    const isLogin = !!useMatch("/login");
    const isWelcome = !!useMatch("/welcome");

    const showDayUi = isIndex || isDay;
    const showTodayButton = !(isRegister || isLogin || isWelcome);

    const {isAuthenticated, isLoading} = useAuth()

    return (
        <div className={"bg-amber-50 dark:bg-gray-900 w-full min-h-dvh md:w-xl dark:text-slate-100"}>
            <header
                className={"bg-amber-100/10 fixed top-0 flex items-center justify-between max-w-xl w-full my-4 px-4 z-10"}>
                <BackButton/>
                {showDayUi && (
                    <Button asChild icon={Settings} label={'Préférences'} iconOnly variant="quiet">
                        <Link to="/profile"/>
                    </Button>
                )}
            </header>
            <main className={"px-4 pt-16 pb-20 h-auto min-h-dvh"}>
                <Outlet/>
            </main>
            <Footer showDayUi={showDayUi} showTodayButton={showTodayButton}/>

            <Link2 aria-hidden="true" className={'absolute left-0 top-0 ' + `${isAuthenticated ? 'text-green-500' : 'text-red-500'}`} />
            <LoaderCircle aria-hidden="true" className={'absolute left-6 top-0 ' + `${isLoading ? 'text-green-500' : 'text-red-500'} ${isLoading ? 'animate-spin' : ''}`} />

        </div>
    );
}