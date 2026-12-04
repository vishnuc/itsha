import YouTube from "./YouTube.tsx";
import TextTool from "./TextTool.tsx";
export default function OthersBody({ wkey }: {
    wkey: string;
}) { return wkey.includes('youtube') ? <YouTube /> : <TextTool />; }
