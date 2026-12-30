export default function Ket({ children }: { children: React.ReactNode }) {
    return <span className="ket">|{children}⟩</span>;
}
