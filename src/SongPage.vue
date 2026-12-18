<script setup lang="ts">
import { ChevronDownIcon } from "@heroicons/vue/16/solid";
import {
    ArrowPathIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    PlayIcon,
    StopIcon,
} from "@heroicons/vue/24/solid";
import { computed, inject, onUnmounted, ref, watch } from "vue";
import type { Cue, Tic } from "./models";
import { playerContextKey } from "./playerContext";
import { useCatalog } from "./useCatalog";
import { cancelCountoff, playCountoff } from "./useCountoff.ts";
import { useSettings } from "./useSettings";

const props = defineProps<{
    band: string;
    year: string;
    concert: string;
    song: string;
}>();

const playerContext = inject(playerContextKey)!;
const { player, canPlayAudio, showSettings } = playerContext;

const {
    bandsLoaded,
    bandsError,
    ensureBandsLoaded,
    ensurePlaylistLoaded,
    findBand,
    findConcert,
    getCachedPlaylist,
    getPlaylistError,
    findVideo,
} = useCatalog();

const { downbeatLeadMs, getLastCueMeasure, setLastCueMeasure } = useSettings();

const currentBand = computed(() => findBand(props.band));
const currentConcert = computed(() => findConcert(currentBand.value, props.year, props.concert));
const videos = computed(() => getCachedPlaylist(currentBand.value, currentConcert.value));
const playlistError = computed(() => getPlaylistError(currentBand.value, currentConcert.value));
const video = computed(() => findVideo(videos.value, props.song));

const currentCue = ref<Cue>();
const nextCue = computed(() => {
    if (!video.value || !currentCue.value) return undefined;
    const index = video.value.cues.findIndex((c) => c.measure == currentCue.value?.measure);
    return index >= 0 ? video.value.cues[index + 1] : undefined;
});

const tics = ref<Tic[]>();
const ticIndex = ref(-1);

const isCountoffPlaying = ref(false);
const isLoopOn = ref<boolean>(false);

const loopAt = computed(() => nextCue.value?.seek ?? video.value?.length ?? 0);

let loadingVideoId: string | null = null;
const loadedVideoId = ref<string | null>(null);
let isUnmounted = false;

watch(
    [() => props.band, () => props.year, () => props.concert],
    async () => {
        try {
            await ensureBandsLoaded();
            const band = findBand(props.band);
            const concert = findConcert(band, props.year, props.concert);
            if (band && concert) {
                await ensurePlaylistLoaded(band, concert);
            }
        } catch {
            // Errors are surfaced via bandsError / playlistError
        }
    },
    { immediate: true },
);

watch(
    video,
    (newVideo) => {
        cancelCountoff();
        isCountoffPlaying.value = false;
        isLoopOn.value = false;

        if (!newVideo) {
            currentCue.value = undefined;
            tics.value = undefined;
            return;
        }

        const savedMeasure = getLastCueMeasure(newVideo.id);
        const initialCue =
            (savedMeasure !== undefined
                ? newVideo.cues.find((c) => c.measure == savedMeasure)
                : undefined) ?? newVideo.cues[0];
        currentCue.value = initialCue;
    },
    { immediate: true },
);

watch(
    [video, player.ready],
    async ([newVideo, isReady]) => {
        if (!newVideo || !isReady) return;
        if (loadingVideoId === newVideo.id || loadedVideoId.value === newVideo.id) return;

        const targetId = newVideo.id;
        loadingVideoId = targetId;
        loadedVideoId.value = null;

        player.setMute(true);
        await player.loadVideo(targetId, 0);

        if (isUnmounted || video.value?.id !== targetId) {
            player.pause();
            if (loadingVideoId === targetId) loadingVideoId = null;
            return;
        }

        loadingVideoId = null;
        loadedVideoId.value = targetId;

        if (currentCue.value) {
            player.pause();
            player.seek(currentCue.value.seek);
        }
    },
    { immediate: true },
);

watch(
    currentCue,
    (cue) => {
        if (cue) loadCue(cue);
    },
    { immediate: true },
);

watch(isCountoffPlaying, (isPlaying) => {
    if (!isPlaying) ticIndex.value = -1;
});

watch(player.position, (pos) => {
    if (isLoopOn.value && currentCue.value && pos >= loopAt.value) {
        playCue(currentCue.value);
    }
});

onUnmounted(() => {
    isUnmounted = true;
    cancelCountoff();
    player.pause();
});

function loadCue(cue: Cue) {
    if (isCountoffPlaying.value) {
        cancelCountoff();
        isCountoffPlaying.value = false;
    }

    if (video.value) {
        setLastCueMeasure(video.value.id, cue.measure);
    }

    const newTics: Tic[] = [];
    let beat = 1;
    for (const t of cue.countoff) {
        const isAccent = t != "_" && t.toUpperCase() == t;
        if (isAccent) beat = 1;
        else beat += 1;
        newTics.push({ beat, isAccent });
    }
    tics.value = newTics;

    if (player.ready.value && loadedVideoId.value === video.value?.id) {
        player.pause();
        player.seek(cue.seek);
    }
}

function playCue(cue: Cue) {
    player.pause();
    player.seek(cue.seek);
    player.setMute(false);

    ticIndex.value = -1;

    if (canPlayAudio.value) {
        playCountoff(
            cue.countoff,
            cue.bpm * (player.isHalfSpeed.value ? 0.5 : 1),
            () => (ticIndex.value += 1),
            () => {
                player.play();
                setTimeout(() => (isCountoffPlaying.value = false), 500);
            },
            downbeatLeadMs.value,
        );
        isCountoffPlaying.value = true;
    }
}

function togglePlayPause() {
    if (player.isPlaying.value) {
        player.pause();
    } else if (isCountoffPlaying.value) {
        cancelCountoff();
        isCountoffPlaying.value = false;
    } else if (currentCue.value) {
        playCue(currentCue.value);
    }
}

function stepCue(prev: boolean) {
    if (!video.value) return;
    currentCue.value =
        video.value.cues[
            video.value.cues.findIndex((c) => c.measure == currentCue.value?.measure) +
                (prev ? -1 : 1)
        ];
}
</script>

<template>
    <div>
        <div v-if="bandsError" class="rounded-2xl shadow-xl bg-emerald-50 p-4 text-red-700">
            {{ bandsError }}
        </div>
        <div
            v-else-if="bandsLoaded && !currentBand"
            class="rounded-2xl shadow-xl bg-emerald-50 p-4 space-y-2"
        >
            <div class="font-semibold">Band not found.</div>
            <RouterLink :to="{ name: 'bands' }" class="underline text-emerald-800 inline-block">
                Back to band list
            </RouterLink>
        </div>
        <div
            v-else-if="bandsLoaded && !currentConcert"
            class="rounded-2xl shadow-xl bg-emerald-50 p-4 space-y-2"
        >
            <div class="font-semibold">Concert not found.</div>
            <RouterLink
                :to="{ name: 'concerts', params: { band: currentBand!.id } }"
                class="underline text-emerald-800 inline-block"
            >
                Back to {{ currentBand!.name }}
            </RouterLink>
        </div>
        <div v-else-if="playlistError" class="rounded-2xl shadow-xl bg-emerald-50 p-4 text-red-700">
            {{ playlistError }}
        </div>
        <div
            v-else-if="videos && !video"
            class="rounded-2xl shadow-xl bg-emerald-50 p-4 space-y-2"
        >
            <div class="font-semibold">Song not found.</div>
            <RouterLink
                :to="{
                    name: 'songs',
                    params: {
                        band: currentBand!.id,
                        year: String(currentConcert!.year),
                        concert: currentConcert!.slug,
                    },
                }"
                class="underline text-emerald-800 inline-block"
            >
                Back to song list
            </RouterLink>
        </div>

        <template v-else-if="video && currentCue">
            <div class="bg-emerald-50 rounded-2xl p-4">
                <div class="flex flex-wrap gap-4 gap-y-4 items-center justify-center">
                    <!-- Measure selection -->
                    <div class="flex">
                        <button
                            class="rounded-s-lg bg-emerald-300 px-4 py-2 hover:bg-emerald-400 active:bg-emerald-400 disabled:bg-emerald-200 disabled:text-emerald-600 transition-all"
                            :disabled="currentCue.measure == video.cues.at(0)!.measure"
                            @click="stepCue(true)"
                        >
                            <div class="flex flex-col items-center">
                                <ChevronLeftIcon class="size-8" />
                                <div class="text-sm font-semibold">Prev</div>
                            </div>
                        </button>

                        <div
                            class="bg-emerald-300 px-4 py-2 hover:bg-emerald-400 active:bg-emerald-400 transition-all relative flex items-center"
                        >
                            <div class="border-2 px-3 py-1 text-lg font-semibold">
                                {{ currentCue.measure }}
                            </div>
                            <ChevronDownIcon class="size-5 ms-1 -me-3" />
                            <select
                                v-model="currentCue"
                                class="absolute inset-0 h-full w-full opacity-0"
                            >
                                <option v-for="cue in video.cues" :key="cue.measure" :value="cue">
                                    {{ cue.measure }}
                                </option>
                            </select>
                        </div>

                        <button
                            class="rounded-e-lg bg-emerald-300 px-4 py-2 hover:bg-emerald-400 active:bg-emerald-400 disabled:bg-emerald-200 disabled:text-emerald-600 transition-all"
                            :disabled="currentCue.measure == video.cues.at(-1)!.measure"
                            @click="stepCue(false)"
                        >
                            <div class="flex flex-col items-center">
                                <ChevronRightIcon class="size-8" />
                                <div class="text-sm font-semibold">Next</div>
                            </div>
                        </button>
                    </div>

                    <div class="flex gap-4">
                        <!-- Play/stop button -->
                        <button
                            class="rounded-lg bg-emerald-300 min-w-36 px-4 py-2 hover:bg-emerald-400 active:bg-emerald-400 transition-all"
                            @click="togglePlayPause()"
                        >
                            <div class="flex flex-col items-center">
                                <PlayIcon
                                    v-if="!player.isPlaying.value && !isCountoffPlaying"
                                    class="size-8 -ms-1"
                                />
                                <StopIcon v-else class="size-8" />
                                <div class="text-sm font-semibold">
                                    <div v-if="!player.isPlaying.value && !isCountoffPlaying">
                                        Start
                                    </div>
                                    <div v-else>Stop</div>
                                </div>
                            </div>
                        </button>

                        <!-- Loop button-->
                        <button
                            class="rounded-lg bg-emerald-300 px-4 py-2 min-w-36 hover:bg-emerald-400 active:bg-emerald-400 transition-all"
                            :class="{ 'bg-emerald-800 text-white': isLoopOn }"
                            @click="isLoopOn = !isLoopOn"
                        >
                            <div class="flex flex-col items-center">
                                <ArrowPathIcon class="size-8" />
                                <div class="text-sm font-semibold">
                                    Loop{{
                                        isLoopOn
                                            ? `ing ${currentCue.measure}-${nextCue?.measure ?? "end"}`
                                            : ""
                                    }}
                                </div>
                            </div>
                        </button>
                    </div>

                    <!-- Playback speed switches -->
                    <div>
                        <button
                            class="rounded-s-lg bg-emerald-300 px-4 py-2 text-sm font-semibold hover:bg-emerald-400 active:bg-emerald-400 transition-all"
                            :class="{ 'bg-emerald-800 text-white': !player.isHalfSpeed.value }"
                            @click="player.isHalfSpeed.value = false"
                        >
                            Normal</button
                        ><button
                            class="rounded-e-lg bg-emerald-300 px-4 py-2 text-sm font-semibold hover:bg-emerald-400 active:bg-emerald-400 transition-all"
                            :class="{ 'bg-emerald-800 text-white': player.isHalfSpeed.value }"
                            @click="player.isHalfSpeed.value = true"
                        >
                            Half speed
                        </button>
                    </div>
                </div>

                <div
                    class="mt-2 flex items-baseline justify-center text-lg font-semibold -mb-2 min-h-0 overflow-y-auto"
                >
                    <div
                        v-for="(tic, i) in tics"
                        :key="i"
                        :class="{
                            'text-2xl': tic.isAccent,
                            'bg-emerald-300': i == ticIndex,
                            'border-s border-black': tic.beat == 1,
                        }"
                        class="px-2.5 my-1 py-1"
                    >
                        {{ tic.beat }}
                    </div>
                </div>
            </div>

            <button class="underline mt-2" @click="showSettings()">Video out of sync?</button>
        </template>
    </div>
</template>
