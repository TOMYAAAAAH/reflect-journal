import {useLocation, useNavigate} from 'react-router-dom';
import Button from './buttons/Button.tsx';

export default function TodayButton() {
    const location = useLocation();
    const currentPage = location.pathname;

    const currentMonth = new Date().getMonth() + 1;

    let url: string;
    switch (currentPage) {
        case '/year':
            url = `/month#${currentMonth}`;
            break;
        default:
            url = '/';
    }

    const navigate = useNavigate();

    function navigateTo(url: string) {
        if (currentPage === '/year' || currentPage === '/month') {
            navigate(url, {replace: true, viewTransition: true});
        } else {
            navigate(url, {replace: true});
        }
    }

    return (
        <Button
            onClick={() => navigateTo(url)}
            label="Aujourd'hui"
            size={'lg'}
        />
    );
}
