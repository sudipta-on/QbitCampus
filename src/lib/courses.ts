import data from "../content/courses.json";

export interface Course {
    id: string;
    title: string;
    category: string;
    duration: string;
    description: string;
    tags?: string[];
    colabLink?: string;
    notebookFile?: string;
}

export const courses = data as Course[];
