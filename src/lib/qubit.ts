/** A point on the Bloch sphere (z up, |0> at +z). */
export type Vec = [number, number, number];

export const norm = ([x, y, z]: Vec): Vec => {
    const n = Math.hypot(x, y, z) || 1;
    return [x / n, y / n, z / n];
};

/** Rotate v about a unit axis (right-handed). Single-qubit gates are exactly this. */
export function rotate(v: Vec, axis: Vec, angle: number): Vec {
    const [x, y, z] = v;
    const [a, b, c] = axis;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const along = (a * x + b * y + c * z) * (1 - cos);
    return norm([
        x * cos + (b * z - c * y) * sin + a * along,
        y * cos + (c * x - a * z) * sin + b * along,
        z * cos + (a * y - b * x) * sin + c * along,
    ]);
}
