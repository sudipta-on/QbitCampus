/** BB84, the first quantum key exchange: one photon per bit, each in one of two bases. */
export type Bit = 0 | 1;
export type Basis = "+" | "×";

export interface Round {
    id: number;
    /** What Alice sends */
    bit: Bit; basis: Basis;
    /** What Eve measured and sent on, if she caught this one */
    eve: { bit: Bit; basis: Basis } | null;
    /** The channel turned the photon by 90° on the way */
    knocked: boolean;
    bobBasis: Basis; bobBit: Bit;
    /** Decides whether this round is among those compared in public */
    lot: number;
}
export interface Setup { /** Share of photons Eve catches, 0 to 1 */ eve: number; /** Chance that the channel turns a photon, 0 to 1 */ noise: number }
/** Anything left out is picked at random */
export interface Choice { bit?: Bit; basis?: Basis; bobBasis?: Basis; eveBasis?: Basis }

/** Above this error rate no secret key can be made from BB84 with one-way error correction */
export const LIMIT = 0.11;
/** Fewer compared bits than this say too little about the channel */
export const ENOUGH = 20;

/** Direction of the light's swing in degrees, from level */
export const angleOf = (bit: Bit, basis: Basis) => (basis === "+" ? 0 : 45) + 90 * bit;
/** What a photon swinging at `angle` gives in a basis: Malus's law, one photon at a time */
export const chanceOfZero = (angle: number, basis: Basis) => Math.cos(((angle - angleOf(0, basis)) * Math.PI) / 180) ** 2;

type Dice = () => number;
const measure = (angle: number, basis: Basis, dice: Dice): Bit => {
    const p = chanceOfZero(angle, basis);
    return p > 1 - 1e-9 ? 0 : p < 1e-9 ? 1 : dice() < p ? 0 : 1;
};

export function send(id: number, { eve, noise }: Setup, choice: Choice = {}, dice: Dice = Math.random): Round {
    const flip = (): Basis => (dice() < 0.5 ? "+" : "×");
    const bit = choice.bit ?? (dice() < 0.5 ? 0 : 1);
    const basis = choice.basis ?? flip();
    let light = angleOf(bit, basis);
    let spy: Round["eve"] = null;
    if (dice() < eve) {
        const b = choice.eveBasis ?? flip();
        spy = { basis: b, bit: measure(light, b, dice) };
        light = angleOf(spy.bit, b);
    }
    const knocked = dice() < noise;
    if (knocked) light += 90;
    const bobBasis = choice.bobBasis ?? flip();
    return { id, bit, basis, eve: spy, knocked, bobBasis, bobBit: measure(light, bobBasis, dice), lot: dice() };
}

/** The light after each part of the way: from Alice, past Eve, and at Bob's door */
export function lights(r: Round): [number, number, number] {
    const first = angleOf(r.bit, r.basis);
    const second = r.eve ? angleOf(r.eve.bit, r.eve.basis) : first;
    return [first, second, second + (r.knocked ? 90 : 0)];
}

export const matches = (r: Round) => r.basis === r.bobBasis;
export const wrong = (r: Round) => r.bit !== r.bobBit;

/** Uncertainty of a yes-or-no answer, in bits */
export const entropy = (p: number) => (p <= 0 || p >= 1 ? 0 : -p * Math.log2(p) - (1 - p) * Math.log2(1 - p));
/** Secret bits per kept bit: what is left after correcting errors and squeezing out what Eve may know */
export const secret = (error: number) => (error >= LIMIT ? 0 : Math.max(0, 1 - 2 * entropy(error)));

export interface Outcome {
    kept: Round[];
    /** Half of the kept rounds, compared in public and then thrown away */
    shown: Set<number>;
    errors: number; error: number;
    /** Kept and never spoken about */
    rest: Round[];
    verdict: "few" | "safe" | "stop";
    key: Bit[];
}

/** Everything Alice and Bob work out after the photons have arrived. */
export function settle(rounds: Round[]): Outcome {
    const kept = rounds.filter(matches);
    const sample = [...kept].sort((a, b) => a.lot - b.lot).slice(0, Math.ceil(kept.length / 2));
    const shown = new Set(sample.map((r) => r.id));
    const errors = sample.filter(wrong).length;
    const error = sample.length ? errors / sample.length : 0;
    const rest = kept.filter((r) => !shown.has(r.id));
    const verdict = sample.length < ENOUGH ? "few" : error >= LIMIT ? "stop" : "safe";
    return { kept, shown, errors, error, rest, verdict, key: verdict === "safe" ? squeeze(rest, Math.floor(rest.length * secret(error))) : [] };
}

/** Privacy amplification: every new bit is the parity of a random half of the old ones, so a few known bits tell nothing. */
function squeeze(rest: Round[], length: number): Bit[] {
    if (length === rest.length) return rest.map((r) => r.bit);
    let seed = Math.floor((rest[0]?.lot ?? 0) * 2 ** 32) | 1;
    const next = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0; };
    return Array.from({ length }, () => rest.reduce<number>((sum, r) => sum ^ (next() & 0x10000 ? r.bit : 0), 0) as Bit);
}

/** One-time pad on plain text. Each byte uses up eight bits of key, and is never encrypted without them. */
export function encrypt(text: string, key: Bit[]) {
    const bytes = new TextEncoder().encode(text);
    const pad = Array.from({ length: Math.floor(key.length / 8) }, (_, i) => key.slice(i * 8, i * 8 + 8).reduce<number>((n, b) => n * 2 + b, 0));
    return { bytes, pad, fits: bytes.length <= pad.length, sent: bytes.map((b, i) => b ^ (pad[i] ?? 0)) };
}
