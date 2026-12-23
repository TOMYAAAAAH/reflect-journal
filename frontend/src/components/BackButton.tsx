import {useLocation, useNavigate} from "react-router-dom";
import getMonthFromNumber from "../utils/getMonthFromNumber.ts";
import {ChevronLeft} from "lucide-react";

export default function BackButton() {

    const location = useLocation();
    const currentPage = location.pathname;

    const currentMonth = new Date().getMonth() + 1;

    let url: string = '';
    let label: string = '';

    if (currentPage === '/') {
        url = `/month#${currentMonth}`
        label = getMonthFromNumber(currentMonth);
    }
    else if (currentPage.startsWith('/day')) {
        const month = parseInt(currentPage.split('/')[2]);
        url = `/month#${month}`
        label = getMonthFromNumber(month);
    }
    else if (currentPage === '/profile') {
        url = `/`;
        label = 'Retour';
    }
    else if (currentPage.startsWith('/month')) {
        url = `/year`
        label = 'Année';
    }

    const navigate = useNavigate();

    if (url === '') return null;

    function navigateTo(url: string) {
        if (url === '/year') {

            document.startViewTransition(() => {
                navigate(url, {replace: true})
            })
        } else {
            navigate(url, {replace: true})
        }
    }

    return (
        <button onClick={() => navigateTo(url)} className={'j-btn flex items-center gap-2 rounded-full px-6 h-12 justify-center cursor-pointer'}>
            <ChevronLeft aria-hidden="true" className="size-6" />{label}</button>
    )
}
