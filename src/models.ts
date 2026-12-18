export interface Band {
    id: string;
    name: string;
    shortName?: string;
    concerts: Concert[];
}

export interface Concert {
    year: string | number;
    slug: string;
    name: string;
    playlist?: string;
}

export interface Video {
    name: string;
    slug?: string;
    id: string;
    length: number;
    cues: Cue[];
}

export interface Cue {
    measure: number;
    bpm: number;
    countoff: string;
    seek: number;
}

export interface Tic {
    beat: number;
    isAccent: boolean;
}
