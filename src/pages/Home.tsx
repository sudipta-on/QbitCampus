import { Link } from "react-router-dom";
import CircuitLab from "../components/circuit/CircuitLab";
import ChipMap from "../components/home/ChipMap";
import CourseFan from "../components/home/CourseFan";
import Descent from "../components/home/Descent";
import Pocket from "../components/home/Pocket";
import ToTop from "../components/common/ToTop";
import ToolGrid from "../components/home/ToolGrid";
import TwoSlits from "../components/home/TwoSlits";
import { OFFER_APP } from "../lib/app";

export default function Home() {
    return (
        <>
            <section className="aura"><div className="page pb-16 pt-8 md:pb-24 md:pt-14">
                <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr] lg:items-end lg:gap-10">
                    <h1 className="max-w-2xl text-[2.6rem] leading-[1.04] sm:text-6xl lg:text-[4.25rem]">Build your first quantum circuit</h1>
                    <div>
                        <p className="max-w-md text-lg text-muted">
                            Place a gate and see what changes. When you want to know why, there are free courses with real Qiskit notebooks.
                        </p>
                        <Link to="/courses" className="btn btn-quiet mt-4">Browse courses</Link>
                    </div>
                </div>
                <div className="mt-8 md:mt-10"><CircuitLab /></div>
            </div></section>

            <ToolGrid />

            <TwoSlits />

            <section className="page py-16 md:py-24">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <h2 className="text-3xl md:text-5xl">Learn it properly</h2>
                    <Link to="/courses" className="text-link inline-flex min-h-11 items-center font-medium">See all courses</Link>
                </div>
                <CourseFan />
            </section>

            <Descent />

            <section className="dark bg-[#061430] text-ink">
                <div className="page grid items-center gap-10 py-16 md:grid-cols-2 md:gap-16 md:py-24">
                    <div>
                        <h2 className="text-3xl md:text-5xl">Meet the chip</h2>
                        <p className="mt-4 max-w-md text-lg text-muted">
                            This is how qubits are wired on IBM’s Heron chip. Touch or point at one to see its links. Qubits that aren’t linked need extra steps to interact, so the layout shapes every circuit you run.
                        </p>
                        <Link to="/hardware" className="btn btn-primary mt-6">Explore the hardware in 3D</Link>
                    </div>
                    <ChipMap />
                </div>
            </section>

            {OFFER_APP && <Pocket className="page py-16 md:py-24" />}

            <ToTop />
            <section className="page py-20 text-center md:py-32">
                <h2 className="text-4xl md:text-6xl">Start with one gate</h2>
                <p className="mx-auto mt-4 max-w-md text-lg text-muted">Everything here is free and runs in your browser. No account, nothing to install.</p>
                <div className="mt-7 flex flex-wrap justify-center gap-3">
                    <Link to="/composer" className="btn btn-primary">Build a circuit</Link>
                    <Link to="/courses" className="btn btn-quiet">Browse courses</Link>
                </div>
            </section>
        </>
    );
}
