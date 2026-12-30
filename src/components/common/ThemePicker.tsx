import { Monitor, Moon, Sun } from "lucide-react";
import Slide from "./Slide";
import { useTheme, type ThemeChoice } from "./ThemeProvider";

const OPTIONS: { value: ThemeChoice; label: string; icon: typeof Sun }[] = [
    { value: "system", label: "System", icon: Monitor },
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
];

export default function ThemePicker() {
    const { choice, setChoice } = useTheme();

    return (
        <Slide as="fieldset" current={choice} pill={<span className="absolute inset-0 rounded-full bg-ink" />} className="flex rounded-full border bg-surface p-1 max-sm:w-full">
            <legend className="sr-only">Theme</legend>
            {OPTIONS.map(({ value, label, icon: Icon }) => (
                <label
                    key={value} data-on={choice === value || undefined}
                    className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-2 text-base font-medium text-muted sm:px-4 transition-colors hover:text-ink has-checked:text-bg has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-action"
                >
                    <input
                        type="radio" name="theme" value={value} className="sr-only"
                        checked={choice === value} onChange={() => setChoice(value)}
                    />
                    <Icon size={17} aria-hidden="true" /> {label}
                </label>
            ))}
        </Slide>
    );
}
