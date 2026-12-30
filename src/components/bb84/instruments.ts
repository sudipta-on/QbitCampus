export type Instrument = "laser" | "alice" | "channel" | "eveIn" | "eveBox" | "eveOut" | "bob" | "cube" | "zero" | "one" | "table";

/** Every piece on the bench: its name, and what it is there for */
export const INSTRUMENTS: Record<Instrument, { name: string; does: string; whose?: "Alice" | "Eve" | "Bob" }> = {
    laser: { name: "Laser", whose: "Alice", does: "Turned down so far that it sends one photon at a time, its light swinging level." },
    alice: { name: "Polarisation wheel", whose: "Alice", does: "A half-wave plate. It turns the photon’s light to the angle that carries her bit." },
    channel: { name: "Quantum channel", does: "The way from Alice to Bob: optical fibre, or open air. Eve can tap it." },
    eveIn: { name: "Basis wheel", whose: "Eve", does: "Turns the light to suit the basis she guesses, just before she measures." },
    eveBox: { name: "Eve’s detector", whose: "Eve", does: "Reads the photon. That uses it up, so she has to make a new one." },
    eveOut: { name: "Sending wheel", whose: "Eve", does: "Sets her new photon to the angle she read, then sends it on to Bob." },
    bob: { name: "Polarisation wheel", whose: "Bob", does: "A half-wave plate. It sets the basis he measures in, + or ×." },
    cube: { name: "Polarising beam splitter", whose: "Bob", does: "Lets level light go straight on and turns upright light aside. This sorts 0 from 1." },
    zero: { name: "Detector for 0", whose: "Bob", does: "Counts single photons. When it clicks, Bob writes down a 0." },
    one: { name: "Detector for 1", whose: "Bob", does: "Counts single photons. When it clicks, Bob writes down a 1." },
    table: { name: "Optical bench", does: "A heavy, steady table. The rows of holes hold every part exactly in line." },
};
