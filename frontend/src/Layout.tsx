import {Outlet, useNavigate} from "react-router-dom";
import {useEffect} from "react";

export default function Layout() {

    const navigate = useNavigate();
    useEffect(() => {
        if (!localStorage.getItem('visited')) {
            console.log('welcome');
            navigate('/welcome');
            window.localStorage.setItem('visited', 'true');
        }
    }, [navigate]);


    return (
        <div className={"bg-background text-text w-full min-h-dvh md:w-xl"}>
            <main className={"px-4 pt-16 h-auto min-h-dvh"}>
                <Outlet/>
            </main>

        </div>
    );
}