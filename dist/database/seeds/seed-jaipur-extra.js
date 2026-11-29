"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedJaipurExtra = seedJaipurExtra;
const node_crypto_1 = require("node:crypto");
const drizzle_orm_1 = require("drizzle-orm");
const sharp_1 = __importDefault(require("sharp"));
const schema = __importStar(require("../schema"));
const seed_details_1 = require("./seed-details");
const { bloodBankDirectoryEntries, careDirectoryEntries, careProviderAffiliations, doctorDepartments, doctorHospitalAffiliations, doctors, hospitals, medicalDepartments, } = schema;
function deterministicUuid(seed) {
    const hex = (0, node_crypto_1.createHash)('sha256').update(seed).digest('hex');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
function initials(name) {
    const parts = name.replace(/^dr\.?\s+/i, '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length)
        return 'DR';
    if (parts.length === 1)
        return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
const deptPalette = {
    Cardiology: ['#FCE4E2', '#C93C3C'],
    Dermatology: ['#ECFDF5', '#047857'],
    'ENT (Ear, Nose & Throat)': ['#FEF3C7', '#92400E'],
    Gastroenterology: ['#E0F2FE', '#0369A1'],
    'General Medicine': ['#DCF3EC', '#087D65'],
    'Gynecology & Obstetrics': ['#F3E8FF', '#6B21A8'],
    Neurology: ['#E0E7FF', '#3730A3'],
    Oncology: ['#FCE4E2', '#9B2226'],
    Ophthalmology: ['#E0F2FE', '#0284C7'],
    Orthopedics: ['#D0F7FB', '#006973'],
    Pediatrics: ['#FFF1D6', '#A16207'],
    Pulmonology: ['#E3F7FA', '#006973'],
};
async function makeFacilityJpeg(kind) {
    const isBb = kind === 'blood_bank';
    const bg = isBb ? '#FDECEA' : '#E6F6F0';
    const fg = isBb ? '#B42318' : '#087D65';
    const label = isBb ? 'BLOOD BANK' : 'HOSPITAL &amp; CARE';
    const svg = `<svg width="400" height="240" xmlns="http://www.w3.org/2000/svg">
    <rect width="400" height="240" fill="${bg}"/>
    <circle cx="200" cy="102" r="48" fill="#FFFFFF"/>
    ${isBb
        ? `<path d="M200 66 C214 86 226 102 226 116 a26 26 0 0 1 -52 0 C174 102 186 86 200 66 z" fill="${fg}"/>`
        : `<rect x="191" y="72" width="18" height="60" rx="5" fill="${fg}"/><rect x="170" y="93" width="60" height="18" rx="5" fill="${fg}"/>`}
    <text x="200" y="192" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="${fg}" text-anchor="middle">${label}</text>
  </svg>`;
    return (0, sharp_1.default)(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
}
async function makeDoctorPortraitJpeg(name, dept) {
    const [bg, fg] = deptPalette[dept] ?? ['#E3F7FA', '#006973'];
    const ini = initials(name).replace(/[<>&'"]/g, '');
    const tag = dept.split('(')[0].trim().slice(0, 20).toUpperCase().replace(/[<>&'"]/g, '');
    const svg = `<svg width="400" height="400" xmlns="http://www.w3.org/2000/svg">
    <rect width="400" height="400" fill="${bg}"/>
    <circle cx="200" cy="176" r="102" fill="#FFFFFF"/>
    <circle cx="200" cy="176" r="88" fill="${fg}" fill-opacity="0.1"/>
    <text x="200" y="198" font-family="Arial, sans-serif" font-size="64" font-weight="bold" fill="${fg}" text-anchor="middle">${ini}</text>
    <rect x="64" y="310" width="272" height="42" rx="21" fill="#FFFFFF"/>
    <text x="200" y="337" font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="${fg}" text-anchor="middle">${tag}</text>
  </svg>`;
    return (0, sharp_1.default)(Buffer.from(svg)).jpeg({ quality: 86 }).toBuffer();
}
async function seedJaipurExtra(tx, now) {
    const catalog = (0, seed_details_1.loadDetails)('jaipur/extra-jaipur.json');
    const existingHospKeys = new Set((await tx
        .select({ record_key: hospitals.record_key })
        .from(hospitals)
        .where((0, drizzle_orm_1.inArray)(hospitals.record_key, catalog.hospitals.map((h) => h.record_key)))).map((r) => r.record_key));
    const missingHospitals = catalog.hospitals.filter((h) => !existingHospKeys.has(h.record_key));
    if (missingHospitals.length) {
        const hospImg = await makeFacilityJpeg('hospital');
        for (const h of missingHospitals) {
            const id = deterministicUuid(`care-hospital:${h.record_key}`);
            const rev = deterministicUuid(`hospital-image:${h.record_key}`);
            const imageUrl = `/api/v1/public/hospitals/${id}/image?v=${rev}`;
            const details = {
                specialties: h.specialties,
                qualifications: '',
                registration: '',
                languages: ['English', 'Hindi'],
                providerType: h.hospital_type,
                summary: h.summary_en,
                precautions: 'Confirm availability and emergency status directly by phone.',
                latitude: h.latitude,
                longitude: h.longitude,
            };
            await tx
                .insert(careDirectoryEntries)
                .values({
                id,
                recordKey: h.record_key,
                kind: 'hospital',
                name: h.name_en,
                nameHi: '',
                city: 'Jaipur',
                address: h.address_line1,
                addressHi: '',
                phone: h.phone_1 ? `${h.country_code_1 || '+91'}${h.phone_1}` : null,
                imageUrl,
                imageAlt: h.name_en,
                details,
                published: true,
                reviewedAt: now,
                updatedAt: now,
            })
                .onConflictDoNothing({ target: careDirectoryEntries.recordKey });
            await tx
                .insert(hospitals)
                .values({
                id,
                record_key: h.record_key,
                listed: true,
                name_en: h.name_en,
                name_hi: '',
                hospital_type: h.hospital_type,
                address_line1: h.address_line1,
                landmark: h.landmark,
                city: 'Jaipur',
                state: 'Rajasthan',
                pincode: h.pincode,
                country_code_1: h.country_code_1 || '',
                phone_1: h.phone_1,
                website: h.website,
                latitude: h.latitude,
                longitude: h.longitude,
                is_24_7: h.is_24_7 ?? false,
                specialties: h.specialties,
                summary_en: h.summary_en,
                image_data: hospImg,
                image_alt: h.name_en,
                image_revision: rev,
                updated_at: now,
            })
                .onConflictDoNothing({ target: hospitals.record_key });
        }
    }
    const existingBbKeys = new Set((await tx
        .select({ record_key: bloodBankDirectoryEntries.record_key })
        .from(bloodBankDirectoryEntries)
        .where((0, drizzle_orm_1.inArray)(bloodBankDirectoryEntries.record_key, catalog.bloodBanks.map((b) => b.record_key)))).map((r) => r.record_key));
    const missingBloodBanks = catalog.bloodBanks.filter((b) => !existingBbKeys.has(b.record_key));
    if (missingBloodBanks.length) {
        const bbImg = await makeFacilityJpeg('blood_bank');
        for (const b of missingBloodBanks) {
            const id = deterministicUuid(`blood-bank:${b.record_key}`);
            const rev = deterministicUuid(`blood-bank-image:${b.record_key}`);
            await tx
                .insert(bloodBankDirectoryEntries)
                .values({
                id,
                record_key: b.record_key,
                name_en: b.name_en,
                name_hi: '',
                city: 'Jaipur',
                state: 'Rajasthan',
                pincode: b.pincode,
                landmark: b.landmark,
                address_en: b.address_en,
                address_hi: '',
                country_code: b.country_code || '+91',
                phone: b.phone,
                website: b.website,
                image_url: `/api/v1/public/blood-banks/${id}/image?v=${rev}`,
                image_data: bbImg,
                image_revision: rev,
                is_verified: false,
                is_24_7: b.is_24_7,
                is_government: b.is_government,
                latitude: b.latitude,
                longitude: b.longitude,
                is_active: true,
                updated_at: now,
            })
                .onConflictDoNothing({ target: bloodBankDirectoryEntries.record_key });
        }
    }
    const existingDocKeys = new Set((await tx
        .select({ record_key: doctors.record_key })
        .from(doctors)
        .where((0, drizzle_orm_1.inArray)(doctors.record_key, catalog.doctors.map((d) => d.record_key)))).map((r) => r.record_key));
    const missingDoctors = catalog.doctors.filter((d) => !existingDocKeys.has(d.record_key));
    if (missingDoctors.length) {
        const deptRows = await tx
            .select({ id: medicalDepartments.id, name_en: medicalDepartments.name_en })
            .from(medicalDepartments);
        const deptByName = new Map(deptRows.map((r) => [r.name_en, r.id]));
        const hospRows = await tx
            .select({
            id: hospitals.id,
            record_key: hospitals.record_key,
            name_en: hospitals.name_en,
            address_line1: hospitals.address_line1,
            landmark: hospitals.landmark,
            pincode: hospitals.pincode,
            country_code_1: hospitals.country_code_1,
            phone_1: hospitals.phone_1,
            latitude: hospitals.latitude,
            longitude: hospitals.longitude,
        })
            .from(hospitals)
            .where((0, drizzle_orm_1.inArray)(hospitals.record_key, [...new Set(missingDoctors.map((d) => d.hospital_key))]));
        const hospByKey = new Map(hospRows.map((r) => [r.record_key, r]));
        for (const d of missingDoctors) {
            const deptId = deptByName.get(d.department);
            const hosp = hospByKey.get(d.hospital_key);
            if (!deptId || !hosp)
                continue;
            const id = deterministicUuid(`care-doctor:${d.record_key}`);
            const rev = deterministicUuid(`doctor-image:${d.record_key}`);
            const imageUrl = `/api/v1/public/doctors/${id}/image?v=${rev}`;
            const portrait = await makeDoctorPortraitJpeg(d.name_en, d.department);
            const details = {
                specialties: [d.department],
                qualifications: d.qualifications.join(', '),
                registration: '',
                languages: ['English', 'Hindi'],
                providerType: `${d.department} Specialist`,
                summary: d.summary_en,
                precautions: 'Confirm OPD schedule and availability directly with the hospital before visiting.',
                latitude: hosp.latitude,
                longitude: hosp.longitude,
            };
            await tx
                .insert(careDirectoryEntries)
                .values({
                id,
                recordKey: d.record_key,
                kind: 'doctor',
                name: d.name_en,
                nameHi: '',
                city: 'Jaipur',
                address: hosp.address_line1 || hosp.name_en,
                addressHi: '',
                phone: hosp.phone_1 ? `${hosp.country_code_1 || '+91'}${hosp.phone_1}` : null,
                imageUrl,
                imageAlt: d.name_en,
                details,
                published: true,
                reviewedAt: now,
                updatedAt: now,
            })
                .onConflictDoNothing({ target: careDirectoryEntries.recordKey });
            await tx
                .insert(doctors)
                .values({
                id,
                record_key: d.record_key,
                name_en: d.name_en,
                name_hi: '',
                address_line1: hosp.address_line1 || hosp.name_en,
                landmark: hosp.landmark || '',
                city: 'Jaipur',
                state: 'Rajasthan',
                pincode: hosp.pincode || '',
                country_code_1: hosp.country_code_1 || '+91',
                phone_1: hosp.phone_1,
                latitude: hosp.latitude,
                longitude: hosp.longitude,
                qualifications: d.qualifications,
                languages: ['English', 'Hindi'],
                summary_en: d.summary_en,
                image_data: portrait,
                image_alt: d.name_en,
                image_revision: rev,
                updated_at: now,
            })
                .onConflictDoNothing({ target: doctors.record_key });
            await tx
                .insert(doctorDepartments)
                .values({ doctor_id: id, department_id: deptId })
                .onConflictDoNothing();
            await tx
                .insert(doctorHospitalAffiliations)
                .values({
                doctor_id: id,
                hospital_id: hosp.id,
                role: d.role,
                consultation_mode: 'in_person',
                availability: 'Mon–Sat OPD (Confirm exact slot by phone)',
                days_of_week: [1, 2, 3, 4, 5, 6],
            })
                .onConflictDoNothing();
            await tx
                .insert(careProviderAffiliations)
                .values({ doctorId: id, hospitalId: hosp.id })
                .onConflictDoNothing();
        }
    }
    return {
        extraHospitals: catalog.hospitals.length,
        extraBloodBanks: catalog.bloodBanks.length,
        extraDoctors: catalog.doctors.length,
    };
}
//# sourceMappingURL=seed-jaipur-extra.js.map