import { useLocalStorage } from "@vueuse/core";

const downbeatLeadMs = useLocalStorage("playalong.downbeatLeadMs", 100);
const lastCueByVideo = useLocalStorage<Record<string, number>>("playalong.lastCueByVideo", {});

export function useSettings() {
    function getLastCueMeasure(videoId: string): number | undefined {
        return lastCueByVideo.value[videoId];
    }

    function setLastCueMeasure(videoId: string, measure: number) {
        lastCueByVideo.value = {
            ...lastCueByVideo.value,
            [videoId]: measure,
        };
    }

    return {
        downbeatLeadMs,
        getLastCueMeasure,
        setLastCueMeasure,
    };
}
