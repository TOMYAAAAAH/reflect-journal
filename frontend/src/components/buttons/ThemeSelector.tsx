import {useState} from "react";
import {Moon, Sun, SunMoon} from "lucide-react";
import Button from "./Button.tsx";

export default function ThemeSelector() {

    const currentTheme = localStorage.getItem("theme") || 'system';
    const [theme, setTheme] = useState<string>(currentTheme);

    function updateTheme(theme: string) {

        if (theme === "dark" || theme === "light") {
            localStorage.setItem("theme", theme);
            document.documentElement.classList.toggle(
                "dark",
                theme === "dark"
            );
            setTheme(theme)

        } else {
            localStorage.removeItem("theme");
            document.documentElement.classList.toggle(
                "dark",
                window.matchMedia("(prefers-color-scheme: dark)").matches
            );
            setTheme('system')
        }
    }
    const buttons = [
        {value: "system", label: "Système", icon: SunMoon},
        {value: "light", label: "Clair", icon: Sun},
        {value: "dark", label: "Sombre", icon: Moon}
    ]

    return (<div className={'flex items-center gap-4'}>

        <div className={'bg-background-surface p-1 rounded-full w-fit'}>
            {buttons.map(({value, label, icon}) => (
                <Button key={value} onClick={() => updateTheme(value)} label={label} icon={icon} iconOnly
                        aria-pressed={theme === value}
                        variant={theme === value ? "activeQuiet" : "transparent"}/>
            ))}</div>

    </div>)
}
