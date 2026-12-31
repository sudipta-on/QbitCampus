/**
 * Hardware page content: one entry per way of building a quantum computer. To add another:
 *   1. describe it and its parts here, and draw each part in components/hardware/TechArt,
 *   2. build a model taking BenchModel (see components/hardware/benchTools and IonTrap),
 *   3. register it in MODELS in pages/Hardware.tsx.
 */
export interface HardwarePart {
    id: string;
    name: string;
    /** For refrigerators: how cold it is, in words and in kelvin, warmest and coldest end */
    temperature?: string;
    kelvin?: [warm: number, cold: number];
    body: string;
    /** For parts without smaller pieces: a figure worth knowing */
    fact?: [value: string, says: string];
}

/** Something smaller inside a part. Its picture is in components/hardware/PieceArt. */
export interface Piece { id: string; part: string; name: string; body: string; fact: [value: string, says: string] }

export interface Laser { id: string; name: string; /** Its beam in the model. The real light is often invisible */ color: string; use: string }
/** What each laser is for, by system */
export const LASERS: Record<string, Laser[]> = {
    ion: [
        { id: "ionise", name: "Ionising laser", color: "#9a6cf0", use: "Knocks an electron off atoms from the oven, so the field can hold them." },
        { id: "cool", name: "Cooling laser", color: "#5b8cff", use: "Slows the ions until they settle in a row." },
        { id: "gate", name: "Gate laser", color: "#d8433b", use: "Runs the program. One beam turns a single qubit, two at once link a pair." },
        { id: "read", name: "Readout laser", color: "#e0a030", use: "Resets every qubit to 0 at the start. At the end it makes the 1s glow and leaves the 0s dark." },
    ],
    atom: [
        { id: "cool", name: "Cooling laser", color: "#5b8cff", use: "Slows atoms into a cloud. Later it makes them glow, so a camera can see which spots are filled." },
        { id: "tweezer", name: "Tweezer laser", color: "#d8433b", use: "Bounces off the light shaper, which splits it into one bright point for each atom." },
        { id: "qubit", name: "Qubit laser", color: "#e0a030", use: "Turns single qubits. Some machines use microwaves for this instead." },
        { id: "gate", name: "Gate lasers", color: "#9a6cf0", use: "Two colours from opposite sides. Together they swell an atom, which links it to its neighbour." },
    ],
};
/** Real machines have more than the model */
export const MORE_LASERS: Record<string, string> = {
    ion: "A real machine has more. Ionising takes two colours, helper beams bring back ions that drop into the wrong level, and trapping two kinds of ion doubles the set.",
    atom: "A real machine has more. Helper beams bring back atoms that drop into the wrong level, and a second set of tweezers does the moving.",
};

export const pieces: Piece[] = [
    { id: "vessel", part: "case", name: "Vacuum vessel", body: "The outer can. Pumping the air out leaves nothing to carry heat across the gap, just as in a vacuum flask.", fact: ["Vacuum", "between the room and the cold"] },
    { id: "can50", part: "case", name: "50 K shield", body: "Hangs from the first cooled plate. It soaks up the warmth glowing from the outer can before it gets further in.", fact: ["1,300 times", "less glow than a room-temperature wall"] },
    { id: "can4", part: "case", name: "4 K shield", body: "The same idea again, one plate down. What still leaks past the 50 K shield stops here.", fact: ["4 K", "about the temperature of liquid helium"] },
    { id: "canstill", part: "case", name: "Still shield", body: "The last can, around the coldest plates and the chip. The chip sees only walls at about 1 K.", fact: ["1 K", "colder than outer space"] },
    { id: "cooler", part: "50k", name: "Pulse-tube cooler", body: "Helium gas is squeezed and released over and over. Each push carries heat out, and nothing solid moves in the cold part.", fact: ["2 stages", "one reaches 50 K, the next 4 K"] },
    { id: "plate", part: "50k", name: "Gold-plated plate", body: "Copper spreads heat evenly. A thin coat of gold keeps the surface from tarnishing, so everything bolted to it stays in good contact.", fact: ["Copper", "under a skin of gold"] },
    { id: "hemt", part: "4k", name: "Main amplifiers", body: "Transistors made for the cold. They need too much power to sit any lower, so the answers travel up to them first.", fact: ["40 dB", "ten thousand times the power"] },
    { id: "att4", part: "4k", name: "Attenuators", body: "Each one lets a hundredth of the power through. The noise from the warm room shrinks with the signal.", fact: ["20 dB", "a hundredth gets through"] },
    { id: "pot", part: "still", name: "Still pot", body: "A gentle heater keeps helium-3 boiling out of the liquid, and pumps in the room draw the vapour away.", fact: ["Helium-3", "leaves before helium-4 does"] },
    { id: "coil", part: "still", name: "Coiled heat exchanger", body: "One tube inside another. Cold helium on its way up cools the warmer helium coming down.", fact: ["2 flows", "one up, one down, never mixing"] },
    { id: "step", part: "cold", name: "Stacked heat exchangers", body: "Heat crosses badly between helium and metal at these temperatures. Fine silver powder inside gives them a huge surface to meet on.", fact: ["Silver", "powder, pressed into a sponge"] },
    { id: "attc", part: "cold", name: "Attenuators", body: "The same trick again. Doing it here adds almost no new noise, because the attenuator itself is cold.", fact: ["20 dB", "again, at 0.1 K"] },
    { id: "mixer", part: "mxc", name: "Mixing chamber", body: "Two liquids sit one on top of the other. Helium-3 atoms crossing from the upper to the lower take heat with them, and that is the cooling.", fact: ["6.6%", "helium-3 dissolves even near absolute zero"] },
    { id: "iso", part: "mxc", name: "Isolators", body: "One-way valves for microwaves. The answer passes up; noise coming down from the amplifiers is turned aside.", fact: ["1 way", "a magnet decides which"] },
    { id: "twpa", part: "mxc", name: "First amplifier", body: "Superconducting, and right beside the chip. It lifts the answer before anything else can bury it, and adds close to the least noise physics allows.", fact: ["First", "so its noise matters most"] },
    { id: "filter", part: "mxc", name: "Filters", body: "They pass the band the qubits listen to and soak up everything above it, including stray infrared from warmer stages.", fact: ["4 to 8 GHz", "gets through"] },
    { id: "finger", part: "chip", name: "Cold finger", body: "Copper brackets hold the chip in place and carry its heat up to the coldest plate.", fact: ["Copper", "a road for heat"] },
    { id: "layer3", part: "chip", name: "Qubit layer", body: "Flat metal pads joined by a tiny junction. Keeping them alone on a clean surface helps them hold their state.", fact: ["5 GHz", "roughly what each one rings at"] },
    { id: "layer2", part: "chip", name: "Readout layer", body: "Folded wires that ring at a slightly different note when their qubit is 0 or 1. Listening to them reads the qubit without touching it.", fact: ["7 GHz", "roughly, clear of the qubits"] },
    { id: "layer1", part: "chip", name: "Wiring layer", body: "Control lines run under the qubits here, so even the ones in the middle can be reached.", fact: ["3D", "wires cross without touching"] },
    { id: "layer0", part: "chip", name: "Interposer", body: "The base. Metal-lined holes carry signals and ground through it and hold off stray vibrations of the field.", fact: ["Vias", "holes lined with metal"] },
    { id: "drive", part: "lines", name: "Control lines", body: "Steel cables, because steel carries signals well enough and heat very badly.", fact: ["Steel", "slow to pass on heat"] },
    { id: "readout", part: "lines", name: "Readout lines", body: "Below 4 K these are superconducting, so the faint answer reaches the amplifier almost whole.", fact: ["Nb-Ti", "no resistance below about 9 K"] },
];

export interface HardwareSystem {
    id: string;
    name: string;
    approach: string;
    summary: string;
    /** What it does well, what is hard, and who builds it */
    facts: { label: string; value: string }[];
    parts: HardwarePart[];
    /** What the button on the model does, and what is said while it happens */
    show?: { button: string; steps: string[] };
    sources: { label: string; href: string }[];
}

export const systems: HardwareSystem[] = [
    {
        id: "superconducting",
        name: "Superconducting",
        approach: "Circuits cold enough to lose all resistance",
        summary: "This is a machine like IBM’s. The gold chandelier is a refrigerator. The computer is the small chip hanging at the bottom, and nearly everything above it is there to keep that chip cold and quiet.",
        facts: [
            { label: "Good at", value: "Speed. A two-qubit gate takes well under a millionth of a second, and chips are made with tools the computer industry already has." },
            { label: "Hard part", value: "The cold, and the wiring. Each qubit links only to its neighbours, and no two come out of the factory quite alike." },
            { label: "Who builds it", value: "IBM, Google, Rigetti and IQM. Google’s 105-qubit Willow showed errors falling as its error-correcting code grew." },
        ],
        parts: [
            { id: "case", name: "Vacuum can and shields", temperature: "300 K to 1 K", kelvin: [300, 1], body: "Four cans, one inside the other, keep the warmth of the room away from the chip." },
            { id: "50k", name: "First cooling stage", temperature: "50 K", kelvin: [50, 50], body: "A mechanical cooler works here, with no liquid helium bath. It catches most of the heat leaking in from the room." },
            { id: "4k", name: "Amplifier stage", temperature: "4 K", kelvin: [4, 4], body: "Low-noise amplifiers boost the faint answers coming back from the chip." },
            { id: "still", name: "Still", temperature: "about 1 K", kelvin: [1, 1], body: "Helium-3 boils off here and is pumped away. Its circulation keeps the stages below cooling." },
            { id: "cold", name: "Cold plate", temperature: "about 0.1 K", kelvin: [0.1, 0.1], body: "Stacked heat exchangers and attenuators cool the helium and the wiring once more, so less noise reaches the chip." },
            { id: "mxc", name: "Mixing chamber", temperature: "about 0.015 K", kelvin: [0.015, 0.015], body: "Helium-3 crosses into helium-4 and takes heat with it. This is the coldest plate." },
            { id: "chip", name: "Quantum processor", temperature: "about 0.015 K", kelvin: [0.015, 0.015], body: "Qubits sit on top. Readout, wiring and an interposer get layers of their own, which keeps the qubits undisturbed." },
            { id: "lines", name: "Microwave lines", temperature: "300 K to 0.015 K", kelvin: [300, 0.015], body: "Gates are short microwave bursts. The bends let the metal shrink as it cools." },
        ],
        sources: [{ label: "IBM Quantum hardware", href: "https://www.ibm.com/quantum/hardware" }, { label: "Google’s Willow", href: "https://blog.google/technology/research/google-willow-quantum-chip/" }],
    },
    {
        id: "ion",
        name: "Trapped ion",
        approach: "Charged atoms floating above a chip",
        summary: "Take one electron off an atom and electric fields can hold it in place. Each floating atom is a qubit, and lasers run the gates.",
        facts: [
            { label: "Good at", value: "Accuracy. Ions of one kind are identical, hold their state for seconds, and any two can be brought together for a gate." },
            { label: "Hard part", value: "Speed. A two-qubit gate takes about a thousand times longer than on a superconducting chip, and moving ions around adds more." },
            { label: "Who builds it", value: "Quantinuum, IonQ and AQT. Quantinuum’s Helios has 98 qubits, each a single barium ion." },
        ],
        parts: [
            { id: "ions", name: "Ions", body: "A row of charged atoms, often barium or ytterbium. No steady field can hold a charge still, so this one keeps flipping: each time an ion starts to roll off, the slope turns and brings it back. Use the switches to catch your own.", fact: ["42 million", "flips a second in Quantinuum’s H2. Here it is slowed about ten million times."] },
            { id: "trap", name: "Trap chip", body: "The two long copper rails carry the flipping voltage that holds the ions above the chip, touching nothing. The gold pads beside them set where along the row each ion sits, and move it. Atoms come up through the slot in the middle.", fact: ["1,228", "electrodes on Quantinuum’s Helios"] },
            { id: "lasers", name: "Lasers", body: "Each has its own job and its own window. Point at one to light its beam.", fact: ["99.92%", "of two-qubit gates go right on Helios"] },
            { id: "camera", name: "Readout", body: "A laser makes an ion glow if it is a 1 and leaves it dark if it is a 0. A lens above the top window gathers the light.", fact: ["99.95%", "prepared and read correctly on Helios"] },
            { id: "cooling", name: "Cooling", body: "Squeezed helium pulls heat out in two stages. Each stage holds a metal can around the trap, so the room’s warmth never reaches it. The cold walls also freeze stray gas out of the vacuum, and a rubber joint keeps the cooler’s shaking away. Some machines skip all this and run at room temperature.", fact: ["4.7 K", "at the trap in one research machine, which held rows of over 100 ions for hours"] },
            { id: "vacuum", name: "Vacuum chamber", body: "Almost every bit of air is pumped out, because one stray molecule can knock an ion away. The windows let the lasers in and the ions’ light out.", fact: ["Trillionths", "of normal air pressure, or less"] },
        ],
        show: { button: "Link two ions", steps: ["Two laser beams pick out a pair.", "The whole row swings together. That shared motion carries the link.", "The beams go off. The pair is now entangled.", "Readout light: both glow or both stay dark. They always match, and which one you get is chance."] },
        sources: [{ label: "Helios: a 98-qubit trapped-ion quantum computer", href: "https://arxiv.org/abs/2511.05465" }, { label: "Quantinuum’s H2 trap", href: "https://arxiv.org/abs/2305.03828" }, { label: "a cryogenic ion trap, Pagano et al., 2018", href: "https://arxiv.org/abs/1802.03118" }],
    },
    {
        id: "atom",
        name: "Neutral atom",
        approach: "Atoms held in a grid of light",
        summary: "A lens splits a laser into thousands of bright points, and each one holds a single atom. Moving the light moves the atoms, so the layout can change in the middle of a calculation.",
        facts: [
            { label: "Good at", value: "Size. Thousands of identical atoms fit in a space about a millimetre wide, and any two can be carried together." },
            { label: "Hard part", value: "Moving and reading atoms is slow, and now and then one escapes and has to be replaced." },
            { label: "Who builds it", value: "QuEra, Pasqal, Atom Computing and Infleqtion, along with groups at Harvard and Caltech." },
        ],
        parts: [
            { id: "atoms", name: "Atoms", body: "Rubidium or caesium, one to each point of light. Two levels deep inside each atom serve as 0 and 1. Filling the grid takes a trick, because atoms land in it at random. Try it yourself.", fact: ["51%", "of nearly 12,000 spots filled on the first try at Caltech, before any sorting"] },
            { id: "tweezers", name: "Light tweezers", body: "An atom is drawn to where a beam is brightest and stays there. Slide the beam and the atom comes along.", fact: ["6,100", "atoms held at once at Caltech in 2025"] },
            { id: "rydberg", name: "Lasers", body: "Light does everything here: it gathers the atoms, holds them, runs the gates and reads the answer. Point at a laser to light its beam.", fact: ["99.5%", "of two-atom gates went right at Harvard in 2023"] },
            { id: "optics", name: "Lens and light shaper", body: "A screen of tiny pixels bends one laser into the whole grid, and the lens focuses it. The same lens can photograph the atoms.", fact: ["0.007 mm", "between neighbours, about a tenth of a hair’s width"] },
            { id: "cell", name: "Glass cell and vacuum", body: "Clear walls let light reach the atoms from every side. Pumps on the steel chamber behind keep the air out, and the copper coils make the magnetic field that gathers the cloud. Nothing here is refrigerated; only the atoms are cold.", fact: ["23 minutes", "how long an atom typically stays put at Caltech"] },
        ],
        show: { button: "Link two atoms", steps: ["A beam carries one atom across to another.", "A flash swells them. Only one can swell at a time, and that links the two.", "The atom is carried home, still linked.", "Any pair can meet like this, however far apart they start."] },
        sources: [{ label: "Harvard’s two-atom gates", href: "https://arxiv.org/abs/2304.05420" }, { label: "Caltech’s 6,100 atoms", href: "https://arxiv.org/abs/2403.12021" }, { label: "sorting 256 atoms", href: "https://arxiv.org/abs/2012.12281" }],
    },
    {
        id: "photon",
        name: "Photonic",
        approach: "Particles of light on a chip",
        summary: "Here the qubits never stand still. Single photons race through guides in a chip, and which path a photon takes is its 0 or 1.",
        facts: [
            { label: "Good at", value: "Travel. Light barely notices its surroundings, needs no cold to keep its state, and moves between chips through ordinary fibre." },
            { label: "Hard part", value: "Lost light. A photon that is absorbed is gone, and photons ignore each other, so linking two works only some of the time and must be tried again." },
            { label: "Who builds it", value: "PsiQuantum, Xanadu and Quandela. Xanadu’s Aurora joined 35 chips with 13 km of fibre." },
        ],
        parts: [
            { id: "source", name: "Photon sources", body: "Laser light circles in a tiny ring until, now and then, it turns into a pair of photons. Catching one announces the other.", fact: ["99.5%", "visibility when two photons meet, a sign they are alike"] },
            { id: "guides", name: "Light guides", body: "Strips of silicon that light follows like a pipe. Where two run side by side, a photon can cross over or take both paths at once.", fact: ["99.98%", "of qubits prepared and read correctly on PsiQuantum’s chip"] },
            { id: "shifter", name: "Phase shifters", body: "Each pad slightly changes how fast light passes beneath it. Setting these is how the chip is programmed.", fact: ["One-qubit gates", "are only a change of phase and a crossing"] },
            { id: "detector", name: "Photon detectors", body: "A hair-thin superconducting wire. One photon is enough to break its superconductivity for a moment, and that gives a click.", fact: ["2 K", "so the detectors, at least, need a fridge"] },
            { id: "fibre", name: "Fibre links", body: "Chips join with optical fibre like the kind that carries the internet, so a machine can grow by adding boxes.", fact: ["99.72%", "chip-to-chip accuracy, not counting photons lost"] },
        ],
        show: { button: "Make two photons meet", steps: ["Two photons set off side by side.", "They meet at the crossing in the middle.", "Alike in every way, they leave together, always by the same guide.", "One detector sees both. Which one is chance."] },
        sources: [{ label: "PsiQuantum’s photonic platform", href: "https://arxiv.org/abs/2404.17570" }, { label: "Xanadu’s Aurora", href: "https://www.nature.com/articles/s41586-024-08406-9" }],
    },
];

/** Figures from one leading machine or experiment of each kind, for the comparison. Seconds. */
export const compared: { id: string; gate: number; gateText: string; hold?: number; holdText: string; error: number; links: string; cold: string }[] = [
    { id: "superconducting", gate: 68e-9, gateText: "68 ns", hold: 140e-6, holdText: "140 µs", error: 0.2, links: "Next-door neighbours", cold: "0.015 K, colder than space" },
    { id: "ion", gate: 70e-6, gateText: "70 µs", hold: 1, holdText: "seconds", error: 0.079, links: "Any pair, by moving ions", cold: "Atoms cooled by laser, in vacuum" },
    { id: "atom", gate: 260e-9, gateText: "260 ns", hold: 12.6, holdText: "12.6 s", error: 0.5, links: "Any pair, by moving atoms", cold: "Atoms cooled by laser, in vacuum" },
    { id: "photon", gate: 0, gateText: "", holdText: "", error: 0.78, links: "Wherever the light is sent", cold: "Detectors at 2 K" },
];
