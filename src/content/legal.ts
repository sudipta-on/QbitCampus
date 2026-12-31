import { isShown } from "../lib/catalogue";
/** The site's policies. Keep these in step with what the site really stores and loads. */
export interface Policy {
    path: string;
    name: string;
    title: string;
    description: string;
    /** The whole page in a sentence or two */
    short: string;
    sections: { title: string; text?: string[]; list?: string[] }[];
}

export const UPDATED = "30 December 2026";
export const ISSUES = "https://github.com/sudipta-on/QbitCampus/issues";
const GITHUB_PRIVACY = "https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement";
const contact = { title: "Questions", text: [`Ask on [the project’s GitHub page](${ISSUES}). Issues there are public, so leave out anything private.`] };

/** Text may hold links, written [like this](address) */
export const LEGAL: Policy[] = [
    {
        path: "/terms", name: "Terms", title: "Terms of Use",
        description: "The terms for using QbitCampus: free to use for learning, open source under the MIT licence, and provided as is, with no promise that results are free of errors.",
        short: "Use QbitCampus freely to learn, teach and build. It comes as it is, without a guarantee, so check anything important elsewhere.",
        sections: [
            { title: "Using the site", text: ["By using QbitCampus you agree to these terms. If you don’t agree, please don’t use it.", "It is free, needs no account, and is open to anyone. You may use it on your own, in a classroom or in your research."] },
            { title: "What belongs to whom", list: ["The site’s code is open source under the [MIT licence](https://github.com/sudipta-on/QbitCampus). You may copy, change and share it if you keep the licence notice.", "Circuits you build are yours, and so are the files and pictures you export.", "Some course notebooks show figures or cite work by others. Those stay the property of their owners."] },
            { title: "What we ask of you", list: ["Don’t try to break the site, overload it or get around its security.", "Don’t present a changed copy as the original QbitCampus.", "Don’t use the site for anything against the law."] },
            { title: "Accuracy", text: ["QbitCampus is for learning. The simulators work out ideal quantum states, or simple models of noise. Real machines behave differently.", "Temperatures, chip figures and other facts are checked against published sources, but they can be out of date or wrong. Don’t rely on them for engineering, commercial or safety decisions."] },
            { title: "No guarantee", text: ["The site is provided as is, without warranty of any kind. As far as the law allows, its maker isn’t liable for loss or damage that comes from using it. Nothing here limits rights the law says you can’t give up."] },
            { title: "Other companies and sites", text: ["QbitCampus is an independent project. It isn’t affiliated with or endorsed by IBM, Google, Quantinuum, PsiQuantum or any other company named here. Their names and trademarks belong to them.", "Links lead to sites with terms of their own."] },
            { title: "Changes", text: ["These terms may change as the site does. The date at the top shows the latest version, which applies from then on."] },
            contact,
        ],
    },
    {
        path: "/privacy", name: "Privacy", title: "Privacy Policy",
        description: "QbitCampus has no accounts, ads or tracking. Your circuits and reading progress stay in your browser. See what other services learn when you visit.",
        short: "No accounts, no ads and no tracking. What you make stays in your browser, and we never see it.",
        sections: [
            { title: "What we collect", text: ["Only what you choose to send through the contact and bug report forms. There is no sign-up, no analytics and no advertising. Simulations run on your own device, and circuits are never sent to a server of ours, because there isn’t one."] },
            { title: "What stays in your browser", text: ["The site remembers your theme, your circuit, the layout of the tools and how far you’ve read. It also keeps copies of its own pages and files, so they open faster and work offline. All of this is kept on your device only. You can see the full list, and erase it, on [the cookies page](/cookies)."] },
            { title: "What others can see", list: [
                `The site is hosted on GitHub Pages. GitHub logs visitors’ IP addresses for security, whether or not they’re signed in. See [GitHub’s privacy statement](${GITHUB_PRIVACY}).`,
                "One figure in the VQE course loads from its publisher’s image server. That server receives your IP address, like any site you visit.",
                "“Open in Colab” takes you to Google, whose own policy applies there.",
            ] },
            { title: "Messages you write", text: ["The contact form on [the About page](/about#contact) sends what you write, and your name and email address if you give them, through [Web3Forms](https://web3forms.com/privacy), which passes it to us by email and may keep a copy. We use it only to read and answer you. The Report a bug form goes the same way, and adds the page you were on, your window size, light or dark theme, and your browser’s name and version. Nothing is sent until you press Send, and Web3Forms receives your IP address when you do."] },
            { title: "Links you share", text: ["A link made with the composer’s Share button holds the whole circuit in its address. Anyone with the link can open it, and opening it sends that address to GitHub, which hosts the site. Avoid private information in the names of boxes and registers."] },
            { title: "Files you open and save", text: ["Opening a circuit file reads it on your device. Nothing is uploaded. Files you save go straight to your downloads."] },
            { title: "Your choices", text: ["The only personal information we hold is what you send through the contact and bug report forms. Write to us there to see it, correct it or have it deleted. For the records GitHub keeps, contact GitHub."] },
            { title: "Changes", text: ["If the site ever starts to collect something, this page will say so first, and the date at the top will change."] },
            contact,
        ],
    },
    {
        path: "/cookies", name: "Cookies", title: "Cookies and Saved Data",
        description: "QbitCampus sets no cookies. It saves a few settings in your browser so your circuit and place in a course are still there next time. See and erase them here.",
        short: "QbitCampus sets no cookies. It saves a few things in your browser so they’re still there when you come back.",
        sections: [
            { title: "Why there’s no cookie banner", text: ["Banners ask permission to track you, and this site doesn’t. What it saves is only used to bring back your work and settings and to open pages faster, and is never sent anywhere."] },
            { title: "Turning it off", text: ["You can block saved data in your browser’s settings. Everything still works, but each visit starts fresh."] },
            { title: "Other sites", text: ["Pages you reach through links, such as Google Colab, GitHub or LinkedIn, set cookies under their own policies."] },
            contact,
        ],
    },
    {
        path: "/accessibility", name: "Accessibility", title: "Accessibility",
        description: "How QbitCampus works with a keyboard, a screen reader, larger text and reduced motion, which parts still fall short, and how to report a problem.",
        short: "QbitCampus should work for everyone. Here is what it supports, where it still falls short, and how to tell us.",
        sections: [
            { title: "What works", list: ["Every button, menu and gate can be reached with the keyboard. Gates can be placed without dragging: choose one, then press a wire.", "Charts and diagrams have a text version for screen readers.", "Animations shorten or stop if your device asks for less motion.", "Light and dark themes, and pages that adapt to phones and to enlarged text."] },
            { title: "What falls short", list: ["The 3D models are visual. Their parts are also listed as text, but their shape and layout aren’t described in full.", "Dragging the arrow on the Bloch sphere needs a mouse or a finger. Gates and rotations reach the same states by keyboard.", "Some course notebooks hold images without a description.", "The site hasn’t had an independent accessibility audit."] },
            { title: "Tell us", text: [`If something gets in your way, please [report it on GitHub](${ISSUES}). Say which page it was and what you were using. It’s a public page, so leave out anything private.`] },
        ],
    },
];

/** What the site keeps in the browser, by the name it is stored under */
export const STORED = [
    { key: "qbitcampus-appearance", what: "Light or dark theme", when: "When you choose a theme" },
    { key: "qbitcampus-circuit-2", what: "The circuit in the composer", when: "When you open the composer" },
    { key: "qbitcampus-composer-view", what: "The composer’s layout and the circuit’s name", when: "When you open the composer" },
    { key: "qbitcampus-bloch-windows-3", what: "Where the Bloch sphere’s windows are", when: "When you open the Bloch sphere" },
    { key: "qbitcampus-bloch-settings-2", what: "The Bloch sphere’s settings", when: "When you open the Bloch sphere" },
    { key: "qbitcampus-quiz", what: "Your best score in each course’s quiz", when: "When you finish a quiz" },
    { key: "qbitcampus-contents", what: "Whether a course’s contents are open or closed", when: "When you open or close them" },
    { key: "qbitcampus-bb84-look", what: "Whether the BB84 bench is in 2D or 3D", when: "When you open BB84" },
    { key: "qbitcampus-qft-look", what: "Whether the Fourier transform’s arrows are in 2D or 3D", when: "When you open the Fourier transform" },
    ...(isShown("/playground/shor") ? [{ key: "qbitcampus-shor-best", what: "Your fewest quantum runs for each lock", when: "When you open a lock" }] : []),
    { key: "qbitcampus-contact-sent", what: "When you last sent us a message, so that a program can’t send hundreds", when: "When you send a message" },
    { key: "qbitcampus-tools-used", what: "How often you’ve opened each tool, to list your favourites first", when: "When you open a tool" },
    { key: "quantumverse-progress", what: "How far you’ve read in each course", when: "When you read a course" },
];

/** Where sw.js keeps copies of the site's own files */
export const FILES = "qbitcampus-files";
