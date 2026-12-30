let known: boolean | undefined;
/** Whether this browser can draw in 3D. A failed canvas reports it too late to swap in anything else */
export function hasWebGL(): boolean {
    if (known !== undefined) return known;
    try {
        const gl = document.createElement("canvas").getContext("webgl2");
        gl?.getExtension("WEBGL_lose_context")?.loseContext();
        known = !!gl;
    } catch { known = false; }
    return known;
}
