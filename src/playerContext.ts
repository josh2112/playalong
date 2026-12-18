import type { InjectionKey, Ref } from "vue";
import type { YouTubePlayer } from "./useYouTubePlayer";

export interface PlayerContext {
    player: YouTubePlayer;
    canPlayAudio: Ref<boolean>;
    showSettings: () => void;
}

export const playerContextKey: InjectionKey<PlayerContext> = Symbol("playerContext");
