<script setup lang="ts">
import { ArrowLeftIcon, Cog6ToothIcon } from "@heroicons/vue/24/solid";
import { useWakeLock } from "@vueuse/core";
import { computed, onMounted, provide, ref, useTemplateRef, watch } from "vue";
import { useRoute, useRouter, type RouteLocationRaw } from "vue-router";
import { BUILD_TIMESTAMP } from "./consts.ts";
import { playerContextKey } from "./playerContext.ts";
import SettingsDialog from "./SettingsDialog.vue";
import "./style.css";
import { getBandConcertTitle, useCatalog } from "./useCatalog.ts";
import { useYouTubePlayer } from "./useYouTubePlayer.ts";

const route = useRoute();
const router = useRouter();

const syncDialog = useTemplateRef("syncDialog");
const { request: requestWakeLock } = useWakeLock();
const player = useYouTubePlayer("yt-player");

// The browser will not play audio until the user has interacted with the page.
const canPlayAudio = ref(false);
window.addEventListener("pointerdown", () => (canPlayAudio.value = true), { once: true });

provide(playerContextKey, {
    player,
    canPlayAudio,
    showSettings: () => syncDialog.value?.showModal(),
});

const { ensureBandsLoaded, findBand, findConcert, getCachedPlaylist, findVideo } = useCatalog();

onMounted(() => {
    ensureBandsLoaded().catch(() => {});
    requestWakeLock("screen");
});

const bandParam = computed(() =>
    typeof route.params.band === "string" ? route.params.band : undefined,
);
const yearParam = computed(() =>
    typeof route.params.year === "string" ? route.params.year : undefined,
);
const concertParam = computed(() =>
    typeof route.params.concert === "string" ? route.params.concert : undefined,
);
const songParam = computed(() =>
    typeof route.params.song === "string" ? route.params.song : undefined,
);

const currentBand = computed(() => (bandParam.value ? findBand(bandParam.value) : undefined));
const currentConcert = computed(() =>
    currentBand.value && yearParam.value && concertParam.value
        ? findConcert(currentBand.value, yearParam.value, concertParam.value)
        : undefined,
);
const currentPlaylist = computed(() => getCachedPlaylist(currentBand.value, currentConcert.value));
const currentVideo = computed(() =>
    songParam.value ? findVideo(currentPlaylist.value, songParam.value) : undefined,
);

const isSongRoute = computed(() => route.name === "song");

const backTarget = computed<RouteLocationRaw | null>(() => {
    switch (route.name) {
        case "concerts":
            return { name: "bands" };
        case "songs":
            return bandParam.value
                ? { name: "concerts", params: { band: currentBand.value?.id ?? bandParam.value } }
                : { name: "bands" };
        case "song":
            return bandParam.value && yearParam.value && concertParam.value
                ? {
                      name: "songs",
                      params: {
                          band: currentBand.value?.id ?? bandParam.value,
                          year: currentConcert.value
                              ? String(currentConcert.value.year)
                              : yearParam.value,
                          concert: currentConcert.value?.slug ?? concertParam.value,
                      },
                  }
                : { name: "bands" };
        default:
            return null;
    }
});

const headerTitle = computed(() => {
    switch (route.name) {
        case "bands":
            return "Select a Band";
        case "concerts":
            return currentBand.value?.name ?? "Concerts";
        case "songs":
            return currentBand.value && currentConcert.value
                ? getBandConcertTitle(currentBand.value, currentConcert.value)
                : "Songs";
        case "song":
            return currentVideo.value?.name ?? "Play-Along";
        default:
            return "Play-Along";
    }
});

watch(
    headerTitle,
    (title) => {
        document.title =
            route.name === "bands" || title === "Play-Along"
                ? "Play-Along"
                : `${title} – Play-Along`;
    },
    { immediate: true },
);

function goBack() {
    if (backTarget.value) {
        router.push(backTarget.value);
    }
}
</script>

<template>
    <div class="bg-emerald-300 antialiased">
        <div class="container mx-auto px-4 sm:px-6 lg:px-8 flex flex-col h-dvh overflow-hidden">
            <header
                class="w-full h-12 mx-auto shrink-0 pt-[env(safe-area-inset-top)] flex items-center"
            >
                <button
                    v-if="backTarget"
                    class="rounded-full p-2 hover:bg-emerald-200 active:bg-emerald-400"
                    @click="goBack"
                >
                    <ArrowLeftIcon class="size-6" />
                </button>
                <div class="grow text-lg font-semibold ps-2 truncate">
                    {{ headerTitle }}
                </div>
                <button
                    v-if="isSongRoute"
                    class="rounded-full p-2 hover:bg-emerald-200 active:bg-emerald-400"
                    @click="syncDialog?.showModal()"
                >
                    <Cog6ToothIcon class="size-6" />
                </button>
            </header>

            <RouterView class="flex-1 min-h-0 overflow-y-auto" />

            <footer class="w-full max-w-md mx-auto shrink-0 p-2 pb-[env(safe-area-inset-bottom)]">
                <div class="w-full max-w-3xl mx-auto shrink-0">
                    <div
                        id="yt-player"
                        class="w-full max-w-100 h-30 mx-auto rounded-xl shadow-lg"
                    />
                </div>
                <div class="text-sm italic text-center mt-1 py-1">
                    @ Josh2112 Apps. Built {{ BUILD_TIMESTAMP }}
                </div>
            </footer>
        </div>

        <SettingsDialog ref="syncDialog" />
    </div>
</template>
