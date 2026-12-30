export function download(name: string, content: Blob | string, type = "text/plain") {
    const url = URL.createObjectURL(typeof content === "string" ? new Blob([content], { type }) : content);
    Object.assign(document.createElement("a"), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Draws an SVG at twice its size, for a sharp PNG */
export async function toPng(svg: string): Promise<Blob> {
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const canvas = Object.assign(document.createElement("canvas"), { width: image.naturalWidth * 2, height: image.naturalHeight * 2 });
        canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
        return await new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("Could not draw the image")))));
    } finally {
        URL.revokeObjectURL(url);
    }
}
