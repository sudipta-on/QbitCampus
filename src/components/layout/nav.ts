import { BookOpen, CircuitBoard, FlaskConical, Cpu, House, Info } from "lucide-react";

// Phones show the first five as tabs; About moves to the top bar there
export const NAV = [
    { name: "Home", path: "/", icon: House },
    { name: "Courses", path: "/courses", icon: BookOpen },
    { name: "Hardware", path: "/hardware", icon: Cpu },
    { name: "Playground", path: "/playground", icon: FlaskConical },
    { name: "Composer", path: "/composer", icon: CircuitBoard },
    { name: "About", path: "/about", icon: Info },
];
