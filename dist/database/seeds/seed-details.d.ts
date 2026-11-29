export declare const seedersDir: string;
export declare function loadDetails<T>(file: string): T;
type Bilingual<K extends string> = {
    [P in `${K}_en` | `${K}_hi`]: string;
};
export type DetailStep = Bilingual<'title' | 'instruction'> & {
    seconds: number;
};
export type DetailVideo = {
    id: string;
    title: string;
    author: string;
    match: 'exact' | 'group';
};
export type PostureDetail = {
    title_hi: string;
    steps: DetailStep[];
    video: DetailVideo;
} & Bilingual<'overview' | 'benefits' | 'cautions' | 'modifications'>;
export type SessionDetail = {
    title_hi: string;
    steps: DetailStep[];
    video: DetailVideo | null;
} & Bilingual<'description' | 'preparation' | 'benefits' | 'cautions'>;
export type CommonsImage = {
    file_url: string;
    page_url: string;
    author: string;
    license: string;
};
export type FacilityDetail = {
    email?: string | null;
    corrections?: Record<string, unknown>;
    image?: CommonsImage | null;
    sources?: string[];
};
export type DoctorDetail = {
    profile_url?: string | null;
    experience_years?: number | null;
    consultation_fee?: number | null;
    registration_number?: string | null;
    medical_council?: string | null;
    email?: string | null;
    corrections?: Record<string, unknown>;
    sources?: string[];
};
export {};
