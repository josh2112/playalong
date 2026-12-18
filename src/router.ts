import { createRouter, createWebHistory } from "vue-router";
import BandListPage from "./BandListPage.vue";
import ConcertListPage from "./ConcertListPage.vue";
import SongListPage from "./SongListPage.vue";
import SongPage from "./SongPage.vue";

export const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes: [
        {
            path: "/",
            name: "bands",
            component: BandListPage,
        },
        {
            path: "/:band",
            name: "concerts",
            component: ConcertListPage,
            props: true,
        },
        {
            path: "/:band/:year/:concert",
            name: "songs",
            component: SongListPage,
            props: true,
        },
        {
            path: "/:band/:year/:concert/:song",
            name: "song",
            component: SongPage,
            props: true,
        },
        {
            path: "/:pathMatch(.*)*",
            redirect: { name: "bands" },
        },
    ],
});
