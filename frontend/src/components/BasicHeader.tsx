import {ChevronLeft} from 'lucide-react';
import {Link} from 'react-router-dom';
import Button from './buttons/Button.tsx';

export default function BasicHeader({to = '/'}: {to?: string}) {
    return (
        <header className="fixed top-0 flex items-center justify-between w-full my-4 mx-auto px-4 z-10 inset-x-0 max-w-xl">
            <Button asChild icon={ChevronLeft} label="Retour" variant="quiet">
                <Link to={to} />
            </Button>
        </header>
    );
}
