<script setup lang="ts">
import { CalendarDaysIcon } from "@heroicons/vue/24/solid";
import { computed, onMounted } from "vue";
import { useCatalog } from "./useCatalog";

const props = defineProps<{ band: string }>();

const { bandsLoaded, bandsError, ensureBandsLoaded, findBand } = useCatalog();

const currentBand = computed(() => findBand(props.band));

onMounted(() => {
    ensureBandsLoaded().catch(() => {});
});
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
        <template v-else-if="currentBand">
            <RouterLink
                v-for="concert in currentBand.concerts"
                :key="`${concert.year}-${concert.slug}`"
                :to="{
                    name: 'songs',
                    params: {
                        band: currentBand.id,
                        year: String(concert.year),
                        concert: concert.slug,
                    },
                }"
                class="px-2 py-3 flex gap-2 items-center border-b border-emerald-200 last:border-b-0 hover:bg-emerald-100/70 active:bg-emerald-200/70 transition-colors"
            >
                <CalendarDaysIcon class="size-4 text-emerald-700 mx-1 shrink-0" />
                <div>{{ concert.name }}</div>
            </RouterLink>
        </template>
    </div>
</template>
