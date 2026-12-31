import { isShown } from "./catalogue";
import { SITE } from "../../site.config";
import { courses } from "./courses";
import { LEGAL } from "../content/legal";

/** What search engines and link previews are told about one page */
export interface Page {
    path: string;
    title: string;
    description: string;
    /** Short name, for the trail shown in search results */
    name: string;
    /** For pages that are drawn entirely by script: what the tool does, in words */
    points?: string[];
    data?: object[];
}

const NAME = "QbitCampus";
export const IMAGE = `${SITE}brand/qbitcampus-share.png`;
/** Pages are folders on the server, so their full address ends in a slash */
export const address = (path: string) => SITE + (path === "/" ? "" : `${path.replace(/^\/|\/$/g, "")}/`);

const publisher = { "@type": "Organization", "@id": `${SITE}#organization`, name: NAME, url: SITE, logo: `${SITE}icon-512.png` };
const tool = (path: string, name: string, description: string) => ({
    "@type": ["WebApplication", "LearningResource"], name, description, url: address(path), applicationCategory: "EducationalApplication",
    operatingSystem: "Any", browserRequirements: "Requires JavaScript", isAccessibleForFree: true, inLanguage: "en", publisher: { "@id": publisher["@id"] },
    offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
});

const tools: Page[] = [
    {
        path: "/composer", name: "Circuit composer", title: "Quantum Circuit Composer: build and simulate online",
        description: "Build quantum circuits in your browser. Drag gates, step through the state, plot results, and export Qiskit or OpenQASM 3. Free, with nothing to install.",
        points: ["Drag in gates on up to six qubits, and drop controls on any of them to make CNOT, Toffoli and beyond.", "Make a gate wait for a measured bit or a whole register with if.", "Step through the circuit, or drop a phase disc on any wire, and watch the statevector, the Q-sphere and each qubit’s phase.", "Run 1,024, 4,096 or 10,000 shots, with T1 and T2 relaxation if you want it.", "Take the circuit with you as Qiskit, OpenQASM 3, a picture or a link."],
    },
    {
        path: "/playground/bloch-sphere", name: "Bloch sphere", title: "Interactive Bloch Sphere Simulator in 3D",
        description: "Turn a qubit in 3D. Apply gates, drag the arrow, rotate about any axis and measure in X, Y or Z, with the state and its matrix shown at every step.",
        points: ["Apply Hadamard, Pauli, S, T and √X gates and see the path each one takes.", "Rotate about any axis, or set the state by dragging the arrow.", "Measure in the X, Y or Z basis."],
    },
    {
        path: "/playground/bb84", name: "BB84 key exchange", title: "BB84 Simulator: quantum key distribution in 3D",
        description: "Run the BB84 protocol photon by photon on an optical bench in 2D or 3D. Let Eve listen in, watch the errors she leaves, and turn what is safe into a secret key.",
        points: ["Send polarised photons from Alice to Bob and follow each one through the wheels, the cube and the detectors.", "Let Eve intercept some or all of them, or add noise to the channel.", "Compare bases, check the error rate, make a key and encrypt a message with it."],
    },
    {
        path: "/playground/qft", name: "Fourier transform", title: "Quantum Fourier Transform (QFT) Visualizer in 3D",
        description: "See the quantum Fourier transform at work. Twist a corkscrew of amplitudes until it goes straight, run the circuit gate by gate, and find a hidden period.",
        points: ["Put in a wave, a single number, a repeating pattern or your own state on three or four qubits.", "Twist the state for each answer and watch the arrows line up or cancel.", "Run the QFT circuit gate by gate and see each qubit turn like a clock hand.", "Measure the result, and find a hidden period the way Shor’s algorithm does."],
    },
    {
        path: "/playground/shor", name: "Break a key (Shor)", title: "Shor's Algorithm Game: factor numbers with a quantum computer",
        description: "Break a lock made of two primes with Shor’s algorithm. Hop round a dial of remainders, ask a quantum computer, fit a comb to its answers and find the period.",
        points: ["Pick 15, 21, 35, 77 or a number of your own, and the number to multiply by.", "Walk the loop of remainders by hand, or measure the quantum Fourier transform.", "Fit a comb to the answers to read off the period, with the fractions if you want a hint.", "Turn the period into the two factors, or find out why that number fails."],
    },
].filter((t) => isShown(t.path)).map((t) => ({ ...t, data: [tool(t.path, t.name, t.description)] }));

export const PAGES: Page[] = [
    {
        path: "/", name: "Home", title: "QbitCampus: learn quantum computing by building it",
        description: "Free, interactive quantum computing. Build circuits, watch interference happen, take Qiskit courses and explore a quantum computer in 3D, right in your browser.",
        data: [
            { "@type": "WebSite", "@id": `${SITE}#website`, name: NAME, url: SITE, inLanguage: "en", publisher: { "@id": publisher["@id"] } },
            { ...publisher, sameAs: ["https://github.com/sudipta-on/QbitCampus"] },
        ],
    },
    {
        path: "/courses", name: "Courses", title: "Free Quantum Computing Courses with Qiskit",
        description: "Free quantum computing courses with real Qiskit notebooks: start with qubits and gates, then work through the variational quantum eigensolver.",
        data: [{ "@type": "ItemList", itemListElement: courses.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.title, url: address(`/courses/${c.id}`) })) }],
    },
    ...courses.map((c): Page => {
        const description = `${c.description.replace(/\.?$/, ".")} A free ${c.category.toLowerCase()} course of about ${c.duration}, with a notebook you can read here or run in Colab.`;
        return {
            path: `/courses/${c.id}`, name: c.title, title: `${c.title}: free Qiskit course`, description,
            data: [{
                "@type": "Course", name: c.title, description, url: address(`/courses/${c.id}`), inLanguage: "en", educationalLevel: c.category, isAccessibleForFree: true,
                about: c.tags, provider: publisher, offers: { "@type": "Offer", category: "Free", price: 0, priceCurrency: "USD" },
                hasCourseInstance: { "@type": "CourseInstance", courseMode: "Online", courseWorkload: `PT${parseInt(c.duration)}H` },
            }],
        };
    }),
    {
        path: "/hardware", name: "Hardware", title: "Inside a Quantum Computer: a 3D tour",
        description: "Explore superconducting, trapped-ion, neutral-atom and photonic quantum computers in 3D: what each part does, and how error rates and qubit lifetimes compare.",
    },
    {
        path: "/playground", name: "Playground", title: "Quantum Computing Simulators and Visual Tools",
        description: "Interactive quantum simulators in your browser: turn a qubit on a 3D Bloch sphere, share a secret key photon by photon with BB84, and untwist a wave with the Fourier transform.",
    },
    ...tools,
    {
        path: "/about", name: "About", title: "About QbitCampus",
        description: "QbitCampus is a free, open-source platform for learning quantum computing, with exact simulations that run in your browser. See how it works, who makes it and how to get in touch.",
    },
    ...LEGAL.map(({ path, name, title, description }) => ({ path, name, title, description })),
];

const LOST: Page = { path: "", name: "Not found", title: "Page not found", description: "There’s nothing at this address." };
const clean = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path);
export const pageAt = (path: string) => PAGES.find((p) => p.path === clean(path)) ?? LOST;

/** Home › Courses › VQE, as search results show it */
function trail(page: Page) {
    const steps = page.path.split("/").filter(Boolean).map((_, i, all) => PAGES.find((p) => p.path === `/${all.slice(0, i + 1).join("/")}`)).filter((p) => !!p);
    if (!steps.length) return [];
    return [{ "@type": "BreadcrumbList", itemListElement: [PAGES[0], ...steps].map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.name, item: address(p.path) })) }];
}

type Tag = [tag: "meta" | "link", key: string, id: string, value: string];
function tags(page: Page): Tag[] {
    const url = address(page.path);
    const title = fullTitle(page);
    const meta = (key: string, id: string, value: string): Tag => ["meta", key, id, value];
    if (page === LOST) return [meta("name", "robots", "noindex"), meta("name", "description", page.description)];
    return [
        meta("name", "robots", "index, follow, max-image-preview:large"),
        meta("name", "description", page.description),
        ["link", "rel", "canonical", url],
        meta("property", "og:type", "website"), meta("property", "og:site_name", NAME), meta("property", "og:title", title),
        meta("property", "og:description", page.description), meta("property", "og:url", url), meta("property", "og:image", IMAGE),
        meta("property", "og:image:width", "1200"), meta("property", "og:image:height", "630"), meta("property", "og:image:alt", "QbitCampus"),
        meta("name", "twitter:card", "summary_large_image"), meta("name", "twitter:title", title),
        meta("name", "twitter:description", page.description), meta("name", "twitter:image", IMAGE),
    ];
}
const fullTitle = (page: Page) => (page.title.includes(NAME) ? page.title : `${page.title} | ${NAME}`);
const graph = (page: Page) => JSON.stringify({ "@context": "https://schema.org", "@graph": [...(page.data ?? []), ...trail(page)] }).replace(/</g, "\\u003c");
const safe = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** The page's tags as text, written into its HTML when the site is built */
export function headHtml(path: string): string {
    const page = pageAt(path);
    return [
        `<title>${safe(fullTitle(page))}</title>`,
        ...tags(page).map(([tag, key, id, value]) => `<${tag} data-seo ${key}="${id}" ${tag === "link" ? "href" : "content"}="${safe(value)}" />`),
        ...(page === LOST ? [] : [`<script data-seo type="application/ld+json">${graph(page)}</script>`]),
    ].join("\n  ");
}

/** The same, for moving between pages without a reload */
export function describePage(path: string) {
    const page = pageAt(path);
    document.title = fullTitle(page);
    document.head.querySelectorAll("[data-seo]").forEach((el) => el.remove());
    for (const [tag, key, id, value] of tags(page)) {
        const el = document.createElement(tag);
        el.setAttribute("data-seo", "");
        el.setAttribute(key, id);
        el.setAttribute(tag === "link" ? "href" : "content", value);
        document.head.append(el);
    }
    if (page === LOST) return;
    const data = Object.assign(document.createElement("script"), { type: "application/ld+json", textContent: graph(page) });
    data.setAttribute("data-seo", "");
    document.head.append(data);
}
