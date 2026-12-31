import { useId } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import Slide from "./Slide";
import { useTheme, type ThemeChoice } from "./ThemeProvider";

const OPTIONS: { value: ThemeChoice; label: string; icon: typeof Sun }[] = [
    { value: "system", label: "System", icon: Monitor },
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
];

/** `small` shows the icons alone */
export default function ThemePicker({ small }: { small?: boolean }) {
    const { choice, setChoice } = useTheme();
    const name = useId();

    return (
        <Slide as="fieldset" current={choice} pill={<span className="absolute inset-0 rounded-full bg-ink" />} className={`flex rounded-full border bg-surface ${small ? "p-0.5" : "p-1 max-sm:w-full"}`}>
            <legend className="sr-only">Theme</legend>
            {OPTIONS.map(({ value, label, icon: Icon }) => (
                <label
                    key={value} title={small ? label : undefined} data-on={choice === value || undefined}
                    className={`flex cursor-pointer items-center justify-center gap-2 rounded-full text-base font-medium text-muted ${small ? "size-9 max-md:h-11 min-[360px]:max-md:w-11" : "min-h-11 flex-1 px-2 sm:px-4"} transition-colors hover:text-ink has-checked:text-bg has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-action`}
                >
                    <input
                        type="radio" name={name} value={value} className="sr-only"
                        checked={choice === value} onChange={() => setChoice(value)}
                    />
                    <Icon size={17} aria-hidden="true" /> {small ? <span className="sr-only">{label}</span> : label}
                </label>
            ))}
        </Slide>
    );
}
