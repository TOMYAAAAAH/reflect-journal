import Button from "../components/buttons/Button.tsx";
import ThemeSelector from "../components/buttons/ThemeSelector.tsx";
import {ArrowRight, Sparkles} from "lucide-react";
import BasicHeader from "../components/BasicHeader.tsx";
import {showToast, ToastSeverity} from "../services/toast.ts";

const paletteTokens = [
    {name: "Background", token: "--palette-background"},
    {name: "Surface", token: "--palette-background-surface"},
    {name: "Text", token: "--palette-text"},
    {name: "Text secondary", token: "--palette-text-secondary"},
    {name: "Border", token: "--palette-border"},
    ...Array.from({length: 9}, (_, index) => ({
        name: `Primary ${index + 1}`,
        token: `--palette-primary-${index + 1}`,
    })),
];

const buttonVariants = [
    {value: "transparent", label: "Transparent"},
    {value: "outline", label: "Outline"},
    {value: "quiet", label: "Quiet"},
    {value: "activeQuiet", label: "Active quiet"},
] as const;

const buttonSizes = [
    {value: "sm"},
    {value: "md"},
    {value: "lg"},
] as const;

export default function Dev() {
    return (
        <>
        <BasicHeader/>
        <main className="min-h-dvh bg-background px-5 pb-8 pt-20 text-text sm:px-8">
            <div className="mx-auto flex max-w-4xl flex-col gap-10">
                <header className="flex flex-wrap items-end justify-between gap-5">
                    <div>
                        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Design system</h1>
                        <p className="mt-2 text-text-secondary">Palette tokens and button variants in one place.</p>
                    </div>
                    <div>
                        <p className="mb-2 text-sm text-text-secondary">Appearance</p>
                        <ThemeSelector/>
                    </div>
                </header>

                <section aria-labelledby="palette-heading">
                    <div className="mb-4">
                        <h2 id="palette-heading" className="text-xl font-semibold">Palette</h2>
                        <p className="mt-1 text-sm text-text-secondary">
                            Color tokens update with the selected appearance.
                        </p>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {paletteTokens.map(({name, token}) => (
                            <div key={token}
                                 className="flex min-w-0 items-center gap-3 border-b border-border py-3">
                                <span
                                    aria-hidden="true"
                                    className="size-12 shrink-0 rounded-lg border border-border"
                                    style={{backgroundColor: `var(${token})`}}
                                />
                                <span className="min-w-0">
                                    <span className="block font-medium">{name}</span>
                                    <code className="block truncate text-xs text-text-secondary">{token}</code>
                                </span>
                            </div>
                        ))}
                    </div>
                </section>

                <section aria-labelledby="toasts-heading">
                    <h2 id="toasts-heading" className="mb-3 text-xl font-semibold">Toasts</h2>
                    <div className="flex flex-wrap gap-3">
                        {Object.values(ToastSeverity).map(severity => (
                            <Button key={severity} variant="quiet" label={`Toast ${severity}`}
                                    onClick={() => showToast({
                                        title: `Toast ${severity}`,
                                        label: "Ceci est une notification de test.",
                                        severity,
                                    })}/>
                        ))}
                    </div>
                </section>

                <section aria-labelledby="buttons-heading">
                    <div className="mb-4">
                        <h2 id="buttons-heading" className="text-xl font-semibold">Buttons</h2>
                    </div>
                    <div className="divide-y divide-border">
                        {buttonVariants.map(({value, label}) => (
                            <article key={value} className="py-5">
                                <h3 className="mb-3 font-medium">{label}</h3>
                                <div className="overflow-x-auto">
                                    <div className="grid min-w-[24rem] grid-cols-3 items-center justify-items-center gap-x-3 gap-y-4">
                                        {buttonSizes.flatMap(({value: size}) => [
                                            <Button key={`${size}-text`} label="Save" variant={value} size={size}/>,
                                            <Button key={`${size}-icon-text`} label="Save" icon={ArrowRight}
                                                    variant={value} size={size}/>,
                                            <Button key={`${size}-icon-only`} label="More actions" icon={Sparkles}
                                                    iconOnly variant={value} size={size}/>,
                                        ])}
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                </section>
            </div>
        </main>
        </>
    );
}
