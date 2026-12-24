import { useLocalStorage } from "@vueuse/core";

const downbeatLeadMs = useLocalStorage("playalong.downbeatLeadMs", 100);
const lastCueByVideo = useLocalStorage<Record<string, string>>("playalong.lastCueByVideo", {});

export function useSettings() {
    function getLastCueMark(videoId: string): string | undefined {
        const value = lastCueByVideo.value[videoId];
        return value !== undefined ? String(value) : undefined;
    }

    function setLastCueMark(videoId: string, mark: string) {
        lastCueByVideo.value = {
            ...lastCueByVideo.value,
            [videoId]: mark,
        };
    }

    return {
        downbeatLeadMs,
        getLastCueMark,
        setLastCueMark,
    };
}
