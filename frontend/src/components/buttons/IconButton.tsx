import {Link} from "react-router-dom";
import type {LucideIcon} from "lucide-react";

export default function IconButton({url, icon, label}: { url: string, icon: LucideIcon, label: string}) {
    const Icon = icon;

    return (
        <Link to={url} aria-label={label} className={'j-btn flex items-center gap-2 rounded-full size-12 justify-center cursor-pointer'}>
            <Icon aria-hidden="true" className="size-5" />
        </Link>
    )
}
