import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useReducedMotion } from "framer-motion";

const BINS = 72;
const BATCH = 1000; // enough to show the stripes; more only when asked for
const DOWN = 3; // the waves are worked out for every third pixel, then stretched

interface Scene { gap: number; watched: boolean }
/** Everything that follows from the size of the picture and the distance between the slits */
function measure(w: number, h: number, gap: number) {
    const wall = w * 0.24;
    const screen = w * 0.78;
    const long = Math.max(12, w / 48); // one wavelength
    const apart = h * (0.12 + 0.26 * gap);
    return { wall, screen, long, k: (2 * Math.PI) / long, slits: [h / 2 - apart / 2, h / 2 + apart / 2] };
}
type Shape = ReturnType<typeof measure>;
/** Where a particle may land. Unwatched, the two ways add as waves, so they can cancel. Watched, only the chances add. */
function chances(h: number, s: Shape, watched: boolean) {
    const all = Array.from({ length: BINS }, (_, i) => {
        const y = ((i + 0.5) / BINS) * h;
        const [a, b] = s.slits.map((slit) => Math.hypot(s.screen - s.wall, y - slit));
        const spread = Math.exp(-(((y - h / 2) / (h * 0.33)) ** 2));
        return spread * (watched ? 0.5 : Math.cos((s.k * (a - b)) / 2) ** 2);
    });
    const sum = all.reduce((x, y) => x + y, 0);
    return all.map((x) => x / sum);
}

/** Particles go through two slits one at a time, and the stripes they build up come from interference. */
export default function TwoSlits() {
    const reduced = useReducedMotion();
    const canvas = useRef<HTMLCanvasElement>(null);
    const counter = useRef<HTMLElement>(null);
    const more = useRef(() => {});
    const [done, setDone] = useState(false); // the batch has landed
    const [scene, setScene] = useState<Scene>({ gap: 0.5, watched: false });

    useEffect(() => {
        const el = canvas.current!;
        const pen = el.getContext("2d")!;
        const small = document.createElement("canvas");
        const soft = small.getContext("2d")!;
        let [w, h, frame, last, time, owed, total, goal, calm, seen] = [0, 0, 0, 0, 0, 0, 0, BATCH, 0, false];
        let shape: Shape;
        let odds: number[] = [];
        let image: ImageData;
        let ways: [Float32Array, Float32Array];
        const hits = new Float32Array(BINS);
        let dots: [number, number, number][] = []; // place on the screen, and when it landed

        const land = () => {
            let dice = Math.random();
            let bin = 0;
            while (bin < BINS - 1 && dice > odds[bin]) dice -= odds[bin++];
            hits[bin]++;
            total++;
            dots.push([(Math.random() - 0.5) * 22, ((bin + Math.random()) / BINS) * h, time]);
            if (dots.length > 1600) dots.shift();
        };
        const begin = () => {
            const ratio = Math.min(2, devicePixelRatio);
            [w, h] = [el.clientWidth, el.clientHeight];
            if (!w) return;
            [el.width, el.height] = [w * ratio, h * ratio];
            pen.setTransform(ratio, 0, 0, ratio, 0, 0);
            [small.width, small.height] = [Math.ceil(w / DOWN), Math.ceil(h / DOWN)];
            shape = measure(w, h, scene.gap);
            odds = chances(h, shape, scene.watched);
            image = soft.createImageData(small.width, small.height);
            ways = shape.slits.map((slit) => Float32Array.from({ length: small.width * small.height }, (_, i) => Math.hypot((i % small.width) * DOWN - shape.wall, Math.floor(i / small.width) * DOWN - slit))) as typeof ways;
            hits.fill(0);
            [dots, total, goal, owed, calm] = [[], 0, BATCH, 0, 0];
            if (reduced) while (total < goal) land();
        };
        const paint = () => {
            const { wall, screen, k, slits } = shape;
            const [cols, turn] = [small.width, time * 7];
            for (let i = 0; i < ways[0].length; i++) {
                const x = (i % cols) * DOWN;
                let v = 0;
                if (x < wall) v = Math.cos(k * (x - wall) - turn) * 0.55;
                else if (x < screen) {
                    const [a, b] = [ways[0][i], ways[1][i]];
                    const [p, q] = [Math.cos(k * a - turn) / (1 + a * 0.004), Math.cos(k * b - turn) / (1 + b * 0.004)];
                    v = scene.watched ? Math.max(p, q) * 0.5 : (p + q) * 0.62;
                }
                const at = i * 4;
                const up = Math.max(0, v);
                image.data[at] = 70 + 110 * up; image.data[at + 1] = 150 + 70 * up; image.data[at + 2] = 255; image.data[at + 3] = 235 * up ** 1.6;
            }
            soft.putImageData(image, 0, 0);
            pen.clearRect(0, 0, w, h);
            pen.imageSmoothingQuality = "high";
            pen.drawImage(small, 0, 0, w, h);
            // The wall, with an opening at each slit
            const hole = Math.max(7, h * 0.022);
            pen.fillStyle = "#dfe7f2";
            let from = 0;
            for (const y of [...slits, h + hole]) { pen.fillRect(wall - 2.5, from, 5, y - hole - from); from = y + hole; }
            if (scene.watched) for (const y of slits) {
                pen.strokeStyle = "#f3b84b"; pen.lineWidth = 2;
                pen.beginPath(); pen.arc(wall, y, hole + 7, 0, 7); pen.stroke();
            }
            pen.fillStyle = "rgb(255 255 255 / 0.1)";
            pen.fillRect(screen, 0, 26, h);
            for (const [dx, y, born] of dots) {
                const fresh = reduced ? 0 : Math.max(0, 1 - (time - born) * 2.2);
                pen.fillStyle = `rgb(255 ${200 + 40 * fresh} ${110 + 120 * fresh} / ${0.55 + 0.45 * fresh})`;
                pen.beginPath(); pen.arc(screen + 13 + dx, y, 1.3 + 3 * fresh, 0, 7); pen.fill();
            }
            // How many landed at each height
            const top = Math.max(6, ...hits);
            pen.fillStyle = "#f3b84b";
            const each = h / BINS;
            hits.forEach((n, i) => { pen.globalAlpha = 0.9; pen.fillRect(screen + 34, i * each + 0.75, (n / top) * (w - screen - 48), each - 1.5); });
            pen.globalAlpha = 1;
            if (counter.current) counter.current.textContent = total.toLocaleString("en");
        };
        const tick = (now: number) => {
            const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
            last = now;
            // Once the last one is in, the waves slow to a stop
            if (total >= goal) calm += dt;
            time += dt * Math.max(0, 1 - calm / 1.4);
            // A few at first, so each one is seen to land, then faster
            owed += dt * Math.min(240, 14 + total * 0.35);
            while (owed >= 1) { owed--; if (total < goal) land(); }
            paint();
            if (calm >= 1.4) { frame = 0; setDone(true); return; }
            frame = seen ? requestAnimationFrame(tick) : 0;
        };
        const go = () => { if (seen && !frame && !reduced && w && calm < 1.4) { last = 0; frame = requestAnimationFrame(tick); } };
        more.current = () => {
            [goal, calm, owed] = [total + BATCH, 0, 0];
            if (reduced) { while (total < goal) land(); paint(); return; }
            setDone(false);
            go();
        };
        const size = new ResizeObserver(() => { if (el.clientWidth !== w || el.clientHeight !== h) { begin(); setDone(false); if (w) paint(); go(); } });
        size.observe(el);
        const watch = new IntersectionObserver(([e]) => {
            seen = e.isIntersecting;
            go();
        });
        begin();
        if (w) paint();
        watch.observe(el);
        return () => { size.disconnect(); watch.disconnect(); cancelAnimationFrame(frame); };
    }, [scene, reduced]);

    const { gap, watched } = scene;
    const set = (next: Partial<Scene>) => { setDone(false); setScene({ ...scene, ...next }); };
    return (
        <section className="border-y bg-surface" aria-labelledby="slits-title">
            <div className="page py-16 md:py-24">
                <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr] lg:items-end lg:gap-12">
                    <h2 id="slits-title" className="max-w-xl text-3xl md:text-5xl">Quantum algorithms run on interference</h2>
                    <p className="max-w-lg text-lg text-muted">Send particles at two slits, one at a time. Each one still lands in stripes, because its two ways through add up or cancel. Algorithms use the same trick to cancel wrong answers.</p>
                </div>
                <div className="mt-8 overflow-hidden rounded-3xl bg-[#071329] text-white md:mt-10">
                    <canvas ref={canvas} className="block h-72 w-full md:h-[26rem]" role="img" aria-label={watched ? "Particles pass two watched slits and land in one broad heap" : "Waves from two slits overlap, and particles land in stripes"} />
                    <div className="dark flex flex-wrap items-center gap-x-10 gap-y-3 border-t border-white/12 px-5 py-4 [--action:#7db4ff] [--wire:rgb(255_255_255/0.4)] md:px-8">
                        <label className="flex min-w-0 flex-[1_1_16rem] items-center gap-4"><span className="shrink-0">Slits apart</span><input type="range" min={0} max={1} step={0.02} value={gap} onChange={(e) => set({ gap: Number(e.target.value) })} aria-valuetext={`${Math.round(gap * 100)}%`} className="range min-w-0 flex-1" /></label>
                        <button role="switch" aria-checked={watched} onClick={() => set({ watched: !watched })} className="flex h-11 items-center gap-3">
                            <span className={`block h-7 w-12 rounded-full p-1 transition-colors ${watched ? "bg-[#f3b84b]" : "bg-white/30"}`}><span className={`block size-5 rounded-full bg-white transition-transform duration-200 ${watched ? "translate-x-5" : ""}`} /></span>
                            Watch the slits
                        </button>
                        <div className="flex items-center gap-4 max-sm:w-full max-sm:justify-between max-[379px]:flex-wrap max-[379px]:gap-2">
                            <p className="min-w-24 whitespace-nowrap tabular-nums text-white/80"><b ref={counter} className="font-semibold text-white">0</b> landed</p>
                            <button onClick={() => more.current()} disabled={!done && !reduced} className="h-11 shrink-0 whitespace-nowrap rounded-full border border-white/30 px-5 font-medium max-[379px]:w-full transition-colors enabled:border-[#7db4ff] enabled:hover:bg-white/10 disabled:text-white/50">Send {BATCH.toLocaleString("en")} more</button>
                        </div>
                    </div>
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
                    <p aria-live="polite" className="max-w-2xl md:min-h-12">{watched ? "Now you know which way each particle went, and the stripes are gone. Measuring too early does the same to a quantum computer." : "Move the slits apart and the stripes draw closer. Then switch on “Watch the slits” and see what happens to them."}</p>
                    <Link to={`/composer?c=${encodeURIComponent("1~H0.P0@1_2.H0")}`} className="btn btn-quiet">Try it with one qubit</Link>
                </div>
            </div>
        </section>
    );
}
