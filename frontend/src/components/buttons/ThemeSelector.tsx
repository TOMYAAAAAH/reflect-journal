import {useState} from "react";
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
        ["system", "Système"],
        ["light", "Clair"],
        ["dark", "Sombre"]
    ]

    return (<div className={'flex items-center gap-4'}>

        <div className={'bg-background-surface p-1 rounded-full w-fit'}>
            {buttons.map(([value, label]) => (

                <Button key={value} onClick={() => updateTheme(value)} label={label}
                        aria-pressed={theme === value}
                        variant={theme === value ? "activeQuiet" : "transparent"}/>
            ))}</div>

    </div>)
}
