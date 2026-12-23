import {Link} from "react-router-dom";
import type {LucideIcon} from "lucide-react";

export default function Button({url, label, icon: Icon}: { url: string, label: string, icon?: LucideIcon}) {

    return (
        <Link to={url} className={'j-btn flex items-center gap-2 rounded-full px-6 h-12 justify-center cursor-pointer'}>
            {Icon && <Icon aria-hidden="true" className="size-6" />}{label}
        </Link>
    )
}
