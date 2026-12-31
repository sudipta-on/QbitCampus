import { Link } from "react-router-dom";
import Reading, { Part, Sum } from "../tools/Reading";
import { qubitsFor } from "../../lib/shor";

const link = "font-medium text-action hover:underline";

/** Shor's algorithm in a few minutes' reading, with the numbers on the screen */
export default function Theory({ n, a, onClose }: { n: number; a: number; onClose: () => void }) {
    const t = qubitsFor(n);
    return (
        <Reading onClose={onClose}>
            <Part title="A lock made of primes">
                <p>Multiplying two primes takes a moment. Going back, from the product to the primes, takes ordinary computers longer than anyone can wait once the number is large. <b>RSA</b>, which protects much of the internet, relies on that.</p>
            </Part>
            <Part title="Factors hide in a loop">
                <p>Take a number a and look at what its powers leave when divided by {n}:</p>
                <Sum>f(x) = {a}<sup>x</sup> mod {n}</Sum>
                <p>The remainders repeat. The number of hops until they are back at 1 is the <b>period</b> r. If r is even, then {a}<sup>r</sup> − 1 splits in two:</p>
                <Sum>({a}<sup>r/2</sup> − 1)({a}<sup>r/2</sup> + 1)</Sum>
                <p>{n} divides the product. Unless it divides one side whole, each side holds one of its factors, and Euclid’s old method, the gcd, pulls it out.</p>
            </Part>
            <Part title="What the quantum computer does">
                <p>{t} qubits hold every x from 0 to {(2 ** t - 1).toLocaleString("en")} at once, and a second register works out f(x) for all of them. The remainders repeat every r steps, so the state is a wave with that rhythm.</p>
                <p>The <Link to="/playground/qft" className={link}>quantum Fourier transform</Link> turns a rhythm into peaks. A measurement lands on one of them, near a multiple of</p>
                <Sum>2<sup>{t}</sup> ÷ r</Sum>
                <p>That is why a comb with r teeth fits every answer.</p>
            </Part>
            <Part title="From an answer to the period">
                <p>Divide the answer by 2<sup>{t}</sup> and look for the simplest fraction close to it. An ordinary computer does this with <b>continued fractions</b>. The bottom of the fraction is r, or a part of it, so a few runs are often needed.</p>
            </Part>
            <Part title="Why it sometimes fails">
                <p>The period can be odd, or the halfway point can be {n} − 1. Then pick another number and start over. For a product of two odd primes, at least half of the numbers work.</p>
            </Part>
            <Part title="How far away is it?">
                <p>A real key has 2,048 bits. Breaking one would take thousands of error-corrected qubits, built from very many physical ones. No machine is close today, but new locks that quantum computers can’t open this way are already being fitted.</p>
            </Part>
            <Part title="What is made easier here">
                <p>Your browser plays the quantum computer: it finds the period by walking round, then draws answers with the chances a perfect machine would give. That works only because {n} is small.</p>
            </Part>
        </Reading>
    );
}
