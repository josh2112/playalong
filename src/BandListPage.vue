<script setup lang="ts">
import { UserGroupIcon } from "@heroicons/vue/24/solid";
import { onMounted } from "vue";
import { useCatalog } from "./useCatalog";

const { bands, bandsError, ensureBandsLoaded } = useCatalog();

onMounted(() => {
    ensureBandsLoaded().catch(() => {});
});
</script>

<template>
    <div class="rounded-2xl shadow-xl bg-emerald-50">
        <div v-if="bandsError" class="px-4 py-3 text-red-700">
            {{ bandsError }}
        </div>
        <RouterLink
            v-for="band in bands"
            :key="band.id"
            :to="{ name: 'concerts', params: { band: band.id } }"
            class="px-2 py-3 flex gap-2 items-center border-b border-emerald-200 last:border-b-0 hover:bg-emerald-100/70 active:bg-emerald-200/70 transition-colors"
        >
            <UserGroupIcon class="size-4 text-emerald-700 mx-1 shrink-0" />
            <div>{{ band.name }}</div>
        </RouterLink>
    </div>
</template>
