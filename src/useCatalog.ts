import { ref } from "vue";
import type { Band, Concert, Video } from "./models";

const bands = ref<Band[]>([]);
const bandsLoaded = ref(false);
const bandsLoading = ref(false);
const bandsError = ref<string | null>(null);

const playlists = ref<Record<string, Video[]>>({});
const playlistErrors = ref<Record<string, string>>({});

let bandsPromise: Promise<Band[]> | null = null;
const playlistPromises = new Map<string, Promise<Video[]>>();

export function slugify(text: string): string {
    return text
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

export function getVideoSlug(video: Video): string {
    return video.slug || slugify(video.name);
}

export function getConcertKey(bandId: string, year: string | number, concertSlug: string): string {
    return `${bandId.toLowerCase()}/${year}/${concertSlug.toLowerCase()}`;
}

export function getConcertPlaylistPath(band: Band, concert: Concert): string {
    return concert.playlist || `concerts/${band.id}-${concert.year}-${concert.slug}.json`;
}

export function getBandConcertTitle(band: Band, concert: Concert): string {
    const prefix = band.shortName ?? band.name;
    return `${prefix} ${concert.name}`;
}

async function ensureBandsLoaded(): Promise<Band[]> {
    if (bandsLoaded.value) return bands.value;
    if (bandsPromise) return bandsPromise;

    bandsLoading.value = true;
    bandsError.value = null;

    bandsPromise = (async () => {
        try {
            const response = await fetch(`${import.meta.env.BASE_URL}bands.json`);
            if (!response.ok) {
                throw new Error(`Failed to load bands (${response.status})`);
            }
            const data: Band[] = await response.json();
            bands.value = data;
            bandsLoaded.value = true;
            return data;
        } catch (err) {
            bandsError.value = err instanceof Error ? err.message : "Failed to load bands";
            bandsPromise = null;
            throw err;
        } finally {
            bandsLoading.value = false;
        }
    })();

    return bandsPromise;
}

async function ensurePlaylistLoaded(band: Band, concert: Concert): Promise<Video[]> {
    const key = getConcertKey(band.id, concert.year, concert.slug);
    if (playlists.value[key]) return playlists.value[key];

    const existing = playlistPromises.get(key);
    if (existing) return existing;

    const promise = (async () => {
        try {
            const path = getConcertPlaylistPath(band, concert);
            const response = await fetch(`${import.meta.env.BASE_URL}${path}`);
            if (!response.ok) {
                throw new Error(`Failed to load concert songs (${response.status})`);
            }
            const data: Video[] = await response.json();
            playlists.value = {
                ...playlists.value,
                [key]: data,
            };
            const { [key]: _, ...restErrors } = playlistErrors.value;
            playlistErrors.value = restErrors;
            return data;
        } catch (err) {
            playlistErrors.value = {
                ...playlistErrors.value,
                [key]: err instanceof Error ? err.message : "Failed to load concert songs",
            };
            playlistPromises.delete(key);
            throw err;
        }
    })();

    playlistPromises.set(key, promise);
    return promise;
}

function findBand(bandId: string): Band | undefined {
    const normalized = bandId.toLowerCase();
    return bands.value.find((b) => b.id.toLowerCase() === normalized);
}

function findConcert(
    band: Band | undefined,
    year: string,
    concertSlug: string,
): Concert | undefined {
    if (!band) return undefined;
    const normalizedSlug = concertSlug.toLowerCase();
    return band.concerts.find(
        (c) => String(c.year) === year && c.slug.toLowerCase() === normalizedSlug,
    );
}

function getCachedPlaylist(
    band: Band | undefined,
    concert: Concert | undefined,
): Video[] | undefined {
    if (!band || !concert) return undefined;
    return playlists.value[getConcertKey(band.id, concert.year, concert.slug)];
}

function getPlaylistError(
    band: Band | undefined,
    concert: Concert | undefined,
): string | undefined {
    if (!band || !concert) return undefined;
    return playlistErrors.value[getConcertKey(band.id, concert.year, concert.slug)];
}

function findVideo(videos: Video[] | undefined, songParam: string): Video | undefined {
    if (!videos) return undefined;
    const normalized = songParam.toLowerCase();
    return videos.find((v) => getVideoSlug(v) === normalized || v.id === songParam);
}

export function useCatalog() {
    return {
        bands,
        bandsLoaded,
        bandsLoading,
        bandsError,
        playlists,
        ensureBandsLoaded,
        ensurePlaylistLoaded,
        findBand,
        findConcert,
        getCachedPlaylist,
        getPlaylistError,
        findVideo,
    };
}
