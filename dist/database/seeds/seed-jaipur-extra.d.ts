import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
type SeedDatabase = PgDatabase<PgQueryResultHKT, any>;
export declare function seedJaipurExtra(tx: SeedDatabase, now: Date): Promise<{
    extraHospitals: number;
    extraBloodBanks: number;
    extraDoctors: number;
}>;
export {};
