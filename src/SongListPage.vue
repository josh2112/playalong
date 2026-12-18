<script setup lang="ts">
import { MusicalNoteIcon } from "@heroicons/vue/24/solid";
import { computed, watch } from "vue";
import { getVideoSlug, useCatalog } from "./useCatalog";

const props = defineProps<{
    band: string;
    year: string;
    concert: string;
}>();

const {
    bandsLoaded,
    bandsError,
    ensureBandsLoaded,
    ensurePlaylistLoaded,
    findBand,
    findConcert,
    getCachedPlaylist,
    getPlaylistError,
} = useCatalog();

const currentBand = computed(() => findBand(props.band));
const currentConcert = computed(() => findConcert(currentBand.value, props.year, props.concert));
const videos = computed(() => getCachedPlaylist(currentBand.value, currentConcert.value));
const playlistError = computed(() => getPlaylistError(currentBand.value, currentConcert.value));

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
</script>

<template>
    <div class="rounded-2xl shadow-xl bg-emerald-50">
        <div v-if="bandsError" class="px-4 py-3 text-red-700">
            {{ bandsError }}
        </div>
        <div v-else-if="bandsLoaded && !currentBand" class="p-4 space-y-2">
            <div class="font-semibold">Band not found.</div>
            <RouterLink :to="{ name: 'bands' }" class="underline text-emerald-800 inline-block">
                Back to band list
            </RouterLink>
        </div>
        <div v-else-if="bandsLoaded && !currentConcert" class="p-4 space-y-2">
            <div class="font-semibold">Concert not found.</div>
            <RouterLink
                :to="{ name: 'concerts', params: { band: currentBand!.id } }"
                class="underline text-emerald-800 inline-block"
            >
                Back to {{ currentBand!.name }}
            </RouterLink>
        </div>
        <div v-else-if="playlistError" class="px-4 py-3 text-red-700">
            {{ playlistError }}
        </div>
        <template v-else-if="currentBand && currentConcert && videos">
            <RouterLink
                v-for="video in videos"
                :key="video.id"
                :to="{
                    name: 'song',
                    params: {
                        band: currentBand.id,
                        year: String(currentConcert.year),
                        concert: currentConcert.slug,
                        song: getVideoSlug(video),
                    },
                }"
                class="px-2 py-3 flex gap-2 items-center border-b border-emerald-200 last:border-b-0 hover:bg-emerald-100/70 active:bg-emerald-200/70 transition-colors"
            >
                <MusicalNoteIcon class="size-4 text-emerald-700 mx-1 shrink-0" />
                <div>{{ video.name }}</div>
            </RouterLink>
        </template>
    </div>
</template>
