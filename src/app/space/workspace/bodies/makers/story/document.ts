import { writingDocument } from "../writer/document.ts";
import type { StoryDoc } from "./model.ts";
export const storyText = (doc: StoryDoc) => doc.chapters.map(c => `## ${c.title || "Untitled chapter"}\n\n${c.text}`).join("\n\n");
export const storyDocument = (doc: StoryDoc) => writingDocument(doc.title, storyText(doc));
