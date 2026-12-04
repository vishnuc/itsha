export async function copyReference(html: string, plain: string, rich: boolean): Promise<"rich" | "plain"> {
    if (!navigator.clipboard)
        throw new Error("Copy is unavailable in this browser.");
    if (rich && typeof ClipboardItem !== "undefined" && navigator.clipboard.write) {
        try {
            await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([plain], { type: "text/plain" }) })]);
            return "rich";
        }
        catch { }
    }
    await navigator.clipboard.writeText(plain);
    return "plain";
}
