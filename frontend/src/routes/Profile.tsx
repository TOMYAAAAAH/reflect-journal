import {useUser} from "../hooks/useUser.ts";
import getMonthFromNumber from "../utils/getMonthFromNumber.ts";
import ThemeSelector from "../components/buttons/ThemeSelector.tsx";
import {useAuth} from "../hooks/useAuth.ts";
import {Link, useNavigate} from "react-router-dom";

export default function Profile() {

    const {data, isLoading} = useUser();
    const {logout, isAuthenticated, isLoading: isAuthLoading} = useAuth();
    const navigate = useNavigate();

    const disconnect = () => {
        logout();
        navigate("/");
    }

    function getFormatedDate(input: Date | undefined) {
        if (!input) return '';
        const date = new Date(input);
        return date.getDay() + ' ' + getMonthFromNumber(date.getMonth() + 1) + ' ' + date.getFullYear()
    }

    return (
        <>
            {isAuthenticated && !isAuthLoading &&
                <p className={"text-center text-green-500 mt-6 flex gap-2 w-full justify-center items-center"}
                ><i className={"pi pi-check"}></i>Vous êtes connecté</p>
            }
            {!isAuthenticated && !isAuthLoading &&
                <p className={"text-center text-red-500 mt-6 flex gap-2 w-full justify-center items-center"}
                ><i className={"pi pi-times"}></i>Vous n'êtes pas connecté </p>
            }

            <h2 className={'text-3xl my-4'}>Préférences</h2>

            <div>
                <p>Thème</p>
                <ThemeSelector/>
            </div>


            <Link className={"j-btn rounded-full px-6 h-12 flex items-center w-fit mt-4"} to={'/welcome'}>Revoir la bienvenue</Link>


            {isAuthenticated && !isLoading &&

                <>
                    <hr className={'text-gray-500/20 my-2'}/>
                    <h2 className={'text-3xl my-4'}>Compte</h2>

                    <div className="flex items-center justify-between w-full">
                        <span>Email</span>
                        <span>{data?.user?.email}</span>
                    </div>

                    {/*<div className="flex items-center justify-between w-full">*/}
                    {/*    <span>Pseudo</span>*/}
                    {/*    <span>{data?.user?.name}</span>*/}
                    {/*</div>*/}

                    <div className="flex items-center justify-between w-full">
                        <span>Création du compte</span>
                        <span>{getFormatedDate(data?.user?.createdAt)}</span>
                    </div>
                </>
            }

            <hr className={'text-gray-500/20 my-2'}/>

            Besoin d'aide

            <hr className={'text-gray-500/20 my-2'}/>

            <div className="flex items-center justify-between w-full">
                <span>Version</span>
                <span>Alpha 1.2</span>
            </div>

            <hr className={'text-gray-500/20 my-2'}/>

            {isAuthenticated && !isLoading &&

                <button className={'j-btn rounded-full px-6 h-12'} onClick={disconnect}>Me déconnecter</button>
            }

        </>
    )
}