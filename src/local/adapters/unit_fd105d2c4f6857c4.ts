export type UploadedTrack = {
    id: string;
    mime: string;
    bytes: number;
};
export function uploadTrack(tool: string, file: Blob, mime: string, onProgress: (fraction: number) => void, signal?: AbortSignal): Promise<UploadedTrack> { return Promise.resolve({} as UploadedTrack); }
export function deleteCloudTrack(tool: string, id: string): Promise<boolean> { return Promise.resolve(false); }
export const cloudTrackUrl: (tool: string, id: string) => string = ((tool: string, id: string): string => { return ''; });
