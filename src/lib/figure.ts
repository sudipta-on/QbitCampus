import type { Shot } from "../components/bloch/Sphere";

/** A piece of a formula: a ket is set in the notebooks' face, the rest in the page's */
export type Piece = { text: string; ket?: boolean; color?: string };

const SIDE = 560; // the figure's width before it is scaled up
const HEAD = 88;
const FOOT = 64;

/** The ball as a PNG for a report or a slide: the state above it, the steps that led there below, the labels drawn in, on the page's own background. */
export async function drawFigure({ picture, labels }: Shot, state: Piece[], angles: Piece[], steps: Piece[]): Promise<Blob> {
    await document.fonts.load("700 24px KaTeX_Main");
    const page = getComputedStyle(document.body);
    const ink = page.color;
    const face = (ket?: boolean) => (ket ? "KaTeX_Main, serif" : page.fontFamily);
    const k = picture.width / SIDE;
    const sheet = Object.assign(document.createElement("canvas"), { width: picture.width, height: picture.height + (HEAD + (steps.length ? FOOT : 0)) * k });
    const pen = sheet.getContext("2d")!;
    pen.fillStyle = page.backgroundColor;
    pen.fillRect(0, 0, sheet.width, sheet.height);
    pen.drawImage(picture, 0, HEAD * k);
    pen.scale(k, k);
    pen.textBaseline = "middle";

    /** One centred line, a little smaller when it would not fit */
    const line = (pieces: Piece[], y: number, size: number, weight: number) => {
        const width = () => pieces.reduce((sum, p) => { pen.font = `${weight} ${size}px ${face(p.ket)}`; return sum + pen.measureText(p.text).width; }, 0);
        size *= Math.min(1, (SIDE - 40) / width());
        let x = (SIDE - width()) / 2;
        for (const p of pieces) {
            pen.font = `${weight} ${size}px ${face(p.ket)}`;
            pen.fillStyle = p.color ?? ink;
            pen.fillText(p.text, x, y);
            x += pen.measureText(p.text).width;
        }
    };
    line(state, 38, 24, 700);
    line(angles, 70, 17, 500);

    if (steps.length) {
        const [pad, gap, high] = [12, 7, 34];
        const font = (p: Piece) => `${p.ket ? 700 : 600} 17px ${face(p.ket)}`;
        const wide = steps.map((p) => { pen.font = font(p); return pen.measureText(p.text).width + 2 * pad; });
        const all = wide.reduce((a, b) => a + b + gap, -gap);
        const fit = Math.min(1, (SIDE - 32) / all);
        pen.save();
        pen.translate((SIDE - all * fit) / 2, HEAD + SIDE + 12 + high / 2);
        pen.scale(fit, fit);
        let x = 0;
        steps.forEach((p, i) => {
            pen.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--line");
            pen.beginPath();
            pen.roundRect(x, -high / 2, wide[i], high, 8);
            pen.fill();
            pen.font = font(p);
            pen.fillStyle = ink;
            pen.fillText(p.text, x + pad, 1);
            x += wide[i] + gap;
        });
        pen.restore();
    }

    pen.textAlign = "center";
    for (const { text, x, y, color } of labels) {
        pen.font = color ? `600 17px ${face()}` : `700 20px ${face(true)}`;
        pen.fillStyle = color ?? ink;
        pen.fillText(text, x * SIDE, HEAD + y * SIDE);
    }
    return new Promise((done, fail) => sheet.toBlob((b) => (b ? done(b) : fail(new Error("Could not draw the picture"))), "image/png"));
}
