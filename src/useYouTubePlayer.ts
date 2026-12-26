import { onMounted, ref, watch } from "vue";

declare global {
    interface Window {
        YT: any;
        onYouTubeIframeAPIReady: () => void;
    }
}

export const PLAYBACK_RATES = [1, 0.75, 0.5] as const;
export type PlaybackRate = (typeof PLAYBACK_RATES)[number];

export function useYouTubePlayer(elId: string) {
    let player: any;
    let positionUpdateTimer: number | undefined;
    let activeLoadHandler: ((e: any) => void) | null = null;

    const ready = ref(false);
    const isPlaying = ref(false);
    const position = ref(0);
    const playbackRate = ref<PlaybackRate>(1);

    onMounted(() => {
        const init = () => {
            player = new window.YT.Player(elId, {
                playerVars: {
                    playsinline: 1,
                    controls: 0,
                    disablekb: 1,
                    fs: 0,
                },
                events: {
                    onReady: () => (ready.value = true),
                    onStateChange: (e: any) => (isPlaying.value = e.data == 1),
                },
            });
        };

        if (window.YT?.Player) return init();
        window.onYouTubeIframeAPIReady = init;

        const s = document.createElement("script");
        s.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(s);
    });

    watch(isPlaying, (playing) => {
        if (playing) {
            positionUpdateTimer = window.setInterval(
                () => (position.value = player?.getCurrentTime?.() ?? 0),
                100,
            );
        } else {
            clearInterval(positionUpdateTimer);
        }
    });

    watch(playbackRate, (rate) => {
        player?.setPlaybackRate?.(rate);
    });

    const waitForVideoLoaded = async () =>
        new Promise<void>((resolve) => {
            if (activeLoadHandler) {
                player?.removeEventListener?.("onStateChange", activeLoadHandler);
            }
            const handler = (e: any) => {
                if (e.data == 1) {
                    player.removeEventListener("onStateChange", handler);
                    if (activeLoadHandler === handler) {
                        activeLoadHandler = null;
                    }
                    resolve();
                }
            };
            activeLoadHandler = handler;
            player.addEventListener("onStateChange", handler);
        });

    return {
        ready,
        isPlaying,
        position,
        playbackRate,
        // cue paused at a position, so the countoff can run before playback
        loadVideo: async (videoId: string, seconds: number) => {
            if (!player) return;
            const loaded = waitForVideoLoaded();
            player.loadVideoById({ videoId, startSeconds: seconds });
            await loaded;
            player.pauseVideo();
            player.setPlaybackRate(playbackRate.value);
        },
        seek: (seconds: number) => {
            player?.seekTo?.(seconds, true);
            position.value = seconds;
        },
        play: () => player?.playVideo?.(),
        pause: () => player?.pauseVideo?.(),
        setMute: (isMute: boolean) => {
            if (!player) return;
            if (isMute) player.mute();
            else player.unMute();
        },
    };
}

export type YouTubePlayer = ReturnType<typeof useYouTubePlayer>;
