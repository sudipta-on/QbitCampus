/** Phase as a colour that comes back to where it started. Even lightness, so no angle looks stronger. */
export const hue = (degrees: number) => `oklch(0.66 0.13 ${(degrees + 215) % 360})`;
/** Radians as whole degrees from 0 to 359 */
export const turnOf = (radians: number) => (Math.round((radians * 180) / Math.PI) + 360) % 360;
export const degreesOf = ([re, im]: [number, number]) => turnOf(Math.atan2(im, re));

/** Round axis marks from 0 to just past the largest value */
export function axisMarks(largest: number): number[] {
    const raw = Math.max(largest, 1e-6) / 4;
    const power = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw * 0.999)!;
    return Array.from({ length: Math.ceil(largest / step - 1e-6) + 1 }, (_, i) => i * step);
}
