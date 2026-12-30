import { Link } from "react-router-dom";

export default function NotFound() {
    return (
        <div className="page py-16 md:py-28">
            <h1 className="text-4xl md:text-6xl">There’s nothing at this address</h1>
            <p className="mt-4 max-w-md text-lg text-muted">The link may be out of date, or the page may have moved.</p>
            <Link to="/" className="btn btn-primary mt-7">Go to home</Link>
        </div>
    );
}
