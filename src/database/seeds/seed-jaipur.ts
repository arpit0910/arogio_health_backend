import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import sharp from 'sharp';
import * as schema from '../schema';
import { seedWellness } from './seed-wellness';
import { seedJaipurExtra } from './seed-jaipur-extra';
import { seedersDir, loadDetails, type DoctorDetail, type FacilityDetail } from './seed-details';

const {
  bloodBankDirectoryEntries,
  careDirectoryEntries,
  careProviderAffiliations,
  doctorDepartments,
  doctorHospitalAffiliations,
  doctors,
  hospitals,
  medicalDepartments,
  medicalDiseases,
} = schema;

const departmentSvgPaths: Record<string, { bg: string; fg: string; path: string }> = {
  stethoscope: {
    bg: '#DCF3EC',
    fg: '#087D65',
    path: '<path d="M150 115 v45 a50 50 0 0 0 100 0 v-45" fill="none" stroke="#087D65" stroke-width="14" stroke-linecap="round"/><path d="M200 210 v35 a35 35 0 0 0 70 0 v-20" fill="none" stroke="#087D65" stroke-width="14" stroke-linecap="round"/><circle cx="270" cy="212" r="14" fill="#087D65"/>',
  },
  heart: {
    bg: '#FCE4E2',
    fg: '#C93C3C',
    path: '<path d="M200 275 C135 225 110 185 110 152 a42 42 0 0 1 78 -22 l12 18 l12 -18 a42 42 0 0 1 78 22 c0 33 -25 73 -90 123 z" fill="#C93C3C"/>',
  },
  activity: {
    bg: '#D0F7FB',
    fg: '#006973',
    path: '<polyline points="95,205 145,205 172,135 210,265 245,175 268,205 305,205" fill="none" stroke="#006973" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  baby: {
    bg: '#FFF1D6',
    fg: '#A16207',
    path: '<circle cx="200" cy="185" r="62" fill="none" stroke="#A16207" stroke-width="14"/><circle cx="180" cy="175" r="8" fill="#A16207"/><circle cx="220" cy="175" r="8" fill="#A16207"/><path d="M180 205 q20 18 40 0" fill="none" stroke="#A16207" stroke-width="12" stroke-linecap="round"/><path d="M192 123 q8 -18 22 -8" fill="none" stroke="#A16207" stroke-width="12" stroke-linecap="round"/>',
  },
  'heart-handshake': {
    bg: '#F3E8FF',
    fg: '#6B21A8',
    path: '<circle cx="200" cy="165" r="46" fill="none" stroke="#6B21A8" stroke-width="14"/><path d="M200 212 v58 M172 244 h56" fill="none" stroke="#6B21A8" stroke-width="14" stroke-linecap="round"/>',
  },
  brain: {
    bg: '#E0E7FF',
    fg: '#3730A3',
    path: '<path d="M196 130 a42 42 0 0 0 -42 42 a34 34 0 0 0 -10 62 a38 38 0 0 0 52 24 z M204 130 a42 42 0 0 1 42 42 a34 34 0 0 1 10 62 a38 38 0 0 1 -52 24 z" fill="none" stroke="#3730A3" stroke-width="12" stroke-linejoin="round"/>',
  },
  sparkles: {
    bg: '#ECFDF5',
    fg: '#047857',
    path: '<path d="M200 115 l18 55 l55 18 l-55 18 l-18 55 l-18 -55 l-55 -18 l55 -18 z" fill="#047857"/>',
  },
  eye: {
    bg: '#E0F2FE',
    fg: '#0369A1',
    path: '<path d="M105 200 q95 -78 190 0 q-95 78 -190 0 z" fill="none" stroke="#0369A1" stroke-width="14"/><circle cx="200" cy="200" r="28" fill="#0369A1"/>',
  },
  ear: {
    bg: '#FEF3C7',
    fg: '#92400E',
    path: '<path d="M165 180 a45 45 0 1 1 82 25 c-12 18 -20 30 -24 46 a20 20 0 0 1 -38 4" fill="none" stroke="#92400E" stroke-width="14" stroke-linecap="round"/>',
  },
  wind: {
    bg: '#E0F2FE',
    fg: '#0284C7',
    path: '<path d="M120 165 h125 a22 22 0 1 0 -22 -22 M110 205 h155 a22 22 0 1 1 -22 22 M130 245 h95" fill="none" stroke="#0284C7" stroke-width="14" stroke-linecap="round"/>',
  },
  pill: {
    bg: '#DCF3EC',
    fg: '#087D65',
    path: '<rect x="135" y="160" width="130" height="72" rx="36" transform="rotate(-35 200 196)" fill="none" stroke="#087D65" stroke-width="14"/><line x1="176" y1="168" x2="224" y2="224" stroke="#087D65" stroke-width="14"/>',
  },
  shield: {
    bg: '#FCE4E2',
    fg: '#9B2226',
    path: '<path d="M200 120 l68 28 v48 c0 45 -28 78 -68 94 c-40 -16 -68 -49 -68 -94 v-48 z" fill="none" stroke="#9B2226" stroke-width="14" stroke-linejoin="round"/><path d="M200 165 v62 M169 196 h62" fill="none" stroke="#9B2226" stroke-width="14" stroke-linecap="round"/>',
  },
};

async function renderDepartmentIconImage(iconKey: string, name: string): Promise<Buffer> {
  const spec = departmentSvgPaths[iconKey] ?? departmentSvgPaths.stethoscope!;
  const safeName = name.replace(/[<>&'"]/g, '').slice(0, 24);
  const svg = `<svg width="400" height="400" xmlns="http://www.w3.org/2000/svg">
    <rect width="400" height="400" fill="${spec.bg}"/>
    <circle cx="200" cy="196" r="108" fill="#FFFFFF"/>
    ${spec.path}
    <text x="200" y="346" font-family="Arial, sans-serif" font-size="20" font-weight="bold" fill="${spec.fg}" text-anchor="middle">${safeName}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 88 }).toBuffer();
}

const cardStyles = {
  hospital: {
    from: '#E6F6F0',
    to: '#B9E6D6',
    fg: '#087D65',
    badge: 'HOSPITAL',
    icon: '<rect x="-38" y="-110" width="76" height="220" rx="14"/><rect x="-110" y="-38" width="220" height="76" rx="14"/>',
  },
  blood_bank: {
    from: '#FDECEA',
    to: '#F6C4C0',
    fg: '#B42318',
    badge: 'BLOOD BANK',
    icon: '<path d="M0 -120 C40 -60 90 -10 90 40 a90 90 0 0 1 -180 0 C-90 -10 -40 -60 0 -120 z"/>',
  },
  doctor: {
    from: '#E3F7FA',
    to: '#B5E5EC',
    fg: '#006973',
    badge: 'SPECIALIST',
    icon: '<circle cx="0" cy="-55" r="55"/><path d="M-105 115 a105 95 0 0 1 210 0 z"/>',
  },
} as const;

function escapeSvg(text: string) {
  return text.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);
}

// Splits a name into at most two lines of roughly `width` characters.
function wrapLines(text: string, width: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && (last + ' ' + word).length <= width)
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines.length > 2
    ? [
        lines[0]!,
        `${lines
          .slice(1)
          .join(' ')
          .slice(0, width - 1)}…`,
      ]
    : lines;
}

// Fallback artwork when no freely licensed photo exists (800x600, matching photo crops).
async function renderCardImage(
  kind: 'hospital' | 'doctor' | 'blood_bank',
  name: string,
  tag: string,
): Promise<Buffer> {
  const style = cardStyles[kind];
  const lines = wrapLines(name, 26)
    .map((line, i) => `<tspan x="400" dy="${i ? 50 : 0}">${escapeSvg(line)}</tspan>`)
    .join('');
  const svg = `<svg width="800" height="600" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${style.from}"/><stop offset="1" stop-color="${style.to}"/></linearGradient></defs>
    <rect width="800" height="600" fill="url(#g)"/>
    <circle cx="700" cy="80" r="180" fill="#FFFFFF" fill-opacity="0.25"/>
    <circle cx="90" cy="560" r="160" fill="#FFFFFF" fill-opacity="0.2"/>
    <circle cx="400" cy="200" r="130" fill="#FFFFFF"/>
    <g transform="translate(400 200) scale(0.62)" fill="${style.fg}">${style.icon}</g>
    <rect x="300" y="350" width="200" height="40" rx="20" fill="${style.fg}"/>
    <text x="400" y="377" font-family="Arial, sans-serif" font-size="18" font-weight="bold" letter-spacing="2" fill="#FFFFFF" text-anchor="middle">${style.badge}</text>
    <text y="450" font-family="Arial, sans-serif" font-size="40" font-weight="bold" fill="#0A1F1B" text-anchor="middle">${lines}</text>
    <text x="400" y="565" font-family="Arial, sans-serif" font-size="24" fill="${style.fg}" text-anchor="middle">${escapeSvg(tag.slice(0, 40))}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 86 }).toBuffer();
}

// Prefers the downloaded Wikimedia Commons photo (see seeders/jaipur/images/CREDITS.json).
async function recordImage(recordKey: string, fallback: () => Promise<Buffer>) {
  const photo = join(seedersDir, 'jaipur', 'images', `${recordKey}.jpg`);
  return existsSync(photo)
    ? sharp(photo).rotate().resize(800, 600, { fit: 'cover' }).jpeg({ quality: 82 }).toBuffer()
    : fallback();
}

function seedUuid(key: string): string {
  const bytes = createHash('sha256').update(`arogio:jaipur:${key}`).digest().subarray(0, 16);
  bytes[6] = (bytes[6]! & 0x0f) | 0x80;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  return bytes.toString('hex').replace(/^(........)(....)(....)(....)/, '$1-$2-$3-$4-');
}

export const jaipurDepartments = [
  {
    record_key: 'dept-general-medicine',
    name_en: 'General Medicine',
    name_hi: 'सामान्य चिकित्सा',
    description_en:
      'Primary care for fever, infections, diabetes, hypertension, and routine adult health.',
    description_hi:
      'बुखार, संक्रमण, मधुमेह, उच्च रक्तचाप और सामान्य वयस्क स्वास्थ्य के लिए प्राथमिक देखभाल।',
    icon: 'stethoscope',
    sort_order: 1,
  },
  {
    record_key: 'dept-cardiology',
    name_en: 'Cardiology',
    name_hi: 'हृदय रोग विज्ञान',
    description_en: 'Heart, blood pressure, chest pain, ECG, angiography, and cardiac care.',
    description_hi: 'हृदय, रक्तचाप, सीने में दर्द, ईसीजी, एंजियोग्राफी और हृदय देखभाल।',
    icon: 'heart',
    sort_order: 2,
  },
  {
    record_key: 'dept-orthopedics',
    name_en: 'Orthopedics',
    name_hi: 'हड्डी एवं जोड़ रोग',
    description_en: 'Bone fractures, joint pain, arthritis, spine care, and sports injuries.',
    description_hi: 'हड्डी फ्रैक्चर, जोड़ों का दर्द, गठिया, रीढ़ की देखभाल और खेल चोटें।',
    icon: 'activity',
    sort_order: 3,
  },
  {
    record_key: 'dept-pediatrics',
    name_en: 'Pediatrics',
    name_hi: 'बाल रोग विज्ञान',
    description_en: 'Newborn care, childhood vaccinations, growth monitoring, and child illnesses.',
    description_hi: 'नवजात शिशु देखभाल, टीकाकरण, विकास निगरानी और बच्चों की बीमारियां।',
    icon: 'baby',
    sort_order: 4,
  },
  {
    record_key: 'dept-gynecology',
    name_en: 'Gynecology & Obstetrics',
    name_hi: 'स्त्री एवं प्रसूति रोग',
    description_en: 'Maternity care, pregnancy check-ups, menstrual health, and women’s wellness.',
    description_hi: 'मातृत्व देखभाल, गर्भावस्था जांच, मासिक धर्म स्वास्थ्य और महिला कल्याण।',
    icon: 'heart-handshake',
    sort_order: 5,
  },
  {
    record_key: 'dept-neurology',
    name_en: 'Neurology',
    name_hi: 'मस्तिष्क एवं तंत्रिका विज्ञान',
    description_en: 'Migraine, stroke, epilepsy, nerve pain, and memory disorders.',
    description_hi: 'माइग्रेन, स्ट्रोक, मिर्गी, नसों का दर्द और स्मृति संबंधी विकार।',
    icon: 'brain',
    sort_order: 6,
  },
  {
    record_key: 'dept-dermatology',
    name_en: 'Dermatology',
    name_hi: 'त्वचा रोग विज्ञान',
    description_en: 'Skin allergies, rashes, acne, fungal infections, hair, and nail care.',
    description_hi: 'त्वचा की एलर्जी, चकत्ते, मुंहासे, फंगल संक्रमण, बाल और नाखून की देखभाल।',
    icon: 'sparkles',
    sort_order: 7,
  },
  {
    record_key: 'dept-ophthalmology',
    name_en: 'Ophthalmology',
    name_hi: 'नेत्र रोग विज्ञान',
    description_en: 'Eye check-ups, cataract care, vision testing, and retinal screening.',
    description_hi: 'आंखों की जांच, मोतियाबिंद देखभाल, दृष्टि परीक्षण और रेटिना जांच।',
    icon: 'eye',
    sort_order: 8,
  },
  {
    record_key: 'dept-ent',
    name_en: 'ENT (Ear, Nose & Throat)',
    name_hi: 'कान, नाक एवं गला रोग',
    description_en: 'Sinusitis, ear infections, hearing loss, tonsillitis, and throat care.',
    description_hi: 'साइनस, कान का संक्रमण, सुनने की समस्या, टॉन्सिल और गले की देखभाल।',
    icon: 'ear',
    sort_order: 9,
  },
  {
    record_key: 'dept-pulmonology',
    name_en: 'Pulmonology',
    name_hi: 'श्वसन एवं फेफड़े रोग',
    description_en: 'Asthma, COPD, chronic cough, tuberculosis, and sleep-apnea care.',
    description_hi: 'दमा, सीओपीडी, पुरानी खांसी, टीबी और श्वास संबंधी विकारों की देखभाल।',
    icon: 'wind',
    sort_order: 10,
  },
  {
    record_key: 'dept-gastroenterology',
    name_en: 'Gastroenterology',
    name_hi: 'पाचन एवं लिवर रोग',
    description_en: 'Acidity, ulcers, liver care, jaundice, gallbladder, and digestive health.',
    description_hi: 'एसिडिटी, अल्सर, लिवर देखभाल, पीलिया और पाचन तंत्र का स्वास्थ्य।',
    icon: 'pill',
    sort_order: 11,
  },
  {
    record_key: 'dept-oncology',
    name_en: 'Oncology',
    name_hi: 'कैंसर रोग विज्ञान',
    description_en: 'Cancer screening, chemotherapy, radiation therapy, and surgical oncology.',
    description_hi: 'कैंसर जांच, कीमोथेरेपी, रेडिएशन थेरेपी और सर्जिकल ऑन्कोलॉजी।',
    icon: 'shield',
    sort_order: 12,
  },
] as const;

export const jaipurDiseases = [
  {
    record_key: 'disease-hypertension',
    department_key: 'dept-cardiology',
    name_en: 'Hypertension (High Blood Pressure)',
    name_hi: 'उच्च रक्तचाप (हाई बीपी)',
    description_en:
      'Persistent elevated blood pressure in the arteries that increases heart and stroke risk.',
    description_hi:
      'धमनियों में लगातार बढ़ा हुआ रक्तचाप जो हृदय रोग और स्ट्रोक का जोखिम बढ़ाता है।',
    symptoms_en: 'Often silent; may cause headache, dizziness, or shortness of breath when severe.',
    symptoms_hi: 'अक्सर लक्षणहीन; गंभीर स्थिति में सिरदर्द, चक्कर आना या सांस फूलना हो सकता है।',
    precautions_en: 'Limit salt, walk daily, take prescribed medicines regularly, and monitor BP.',
    precautions_hi: 'नमक कम करें, रोजाना टहलें, नियमित दवा लें और बीपी की जांच कराएं।',
    icon: 'heart',
  },
  {
    record_key: 'disease-type2-diabetes',
    department_key: 'dept-general-medicine',
    name_en: 'Type 2 Diabetes',
    name_hi: 'टाइप 2 मधुमेह (डायबिटीज)',
    description_en: 'Chronic condition affecting how the body regulates blood sugar (glucose).',
    description_hi:
      'एक दीर्घकालिक स्थिति जो शरीर में रक्त शर्करा (ग्लूकोज) के स्तर को प्रभावित करती है।',
    symptoms_en: 'Increased thirst, frequent urination, fatigue, and slow-healing wounds.',
    symptoms_hi: 'अधिक प्यास लगना, बार-बार पेशाब आना, थकान और घाव देर से भरना।',
    precautions_en: 'Balanced low-sugar meals, regular exercise, foot care, and HbA1c monitoring.',
    precautions_hi: 'संतुलित कम-शर्करा आहार, नियमित व्यायाम, पैरों की देखभाल और शुगर जांच।',
    icon: 'droplet',
  },
  {
    record_key: 'disease-dengue',
    department_key: 'dept-general-medicine',
    name_en: 'Dengue Fever',
    name_hi: 'डेंगू बुखार',
    description_en: 'Mosquito-borne viral fever common during and after monsoon in Rajasthan.',
    description_hi: 'मच्छर जनित वायरल बुखार जो राजस्थान में मानसून के दौरान और बाद में आम है।',
    symptoms_en: 'High fever, severe headache, pain behind eyes, joint/muscle aches, and rash.',
    symptoms_hi: 'तेज बुखार, गंभीर सिरदर्द, आंखों के पीछे दर्द, जोड़ों में दर्द और चकत्ते।',
    precautions_en:
      'Prevent standing water, use mosquito nets, stay hydrated, and avoid self-medicating with NSAIDs.',
    precautions_hi:
      'पानी जमा न होने दें, मच्छरदानी का उपयोग करें, तरल पदार्थ पिएं और डॉक्टर से मिलें।',
    icon: 'thermometer',
  },
  {
    record_key: 'disease-asthma',
    department_key: 'dept-pulmonology',
    name_en: 'Bronchial Asthma',
    name_hi: 'दमा (अस्थमा)',
    description_en:
      'Chronic airway inflammation causing wheezing, chest tightness, and breathlessness.',
    description_hi:
      'श्वसन मार्ग की सूजन जिससे घरघराहट, सीने में जकड़न और सांस लेने में कठिनाई होती है।',
    symptoms_en: 'Shortness of breath, wheezing, and persistent night or early-morning cough.',
    symptoms_hi: 'सांस फूलना, सीटी जैसी आवाज आना और रात या सुबह के समय लगातार खांसी।',
    precautions_en:
      'Avoid dust and smoke triggers, carry prescribed rescue inhaler, and practice gentle breathing.',
    precautions_hi: 'धूल और धुएं से बचें, निर्धारित इनहेलर साथ रखें और सहज श्वास अभ्यास करें।',
    icon: 'wind',
  },
  {
    record_key: 'disease-osteoarthritis',
    department_key: 'dept-orthopedics',
    name_en: 'Osteoarthritis (Knee & Joint Pain)',
    name_hi: 'जोड़ों का दर्द (ऑस्टियोआर्थराइटिस)',
    description_en: 'Wear-and-tear arthritis affecting knees, hips, and hands.',
    description_hi: 'घुटनों, कूल्हों और हाथों के जोड़ों में घिसाव के कारण होने वाला दर्द और जकड़न।',
    symptoms_en: 'Joint stiffness after rest, aching during movement, and mild swelling.',
    symptoms_hi: 'आराम के बाद जोड़ों में जकड़न, चलने पर दर्द और हल्की सूजन।',
    precautions_en:
      'Maintain healthy weight, do low-impact chair/mat exercises, and avoid deep squatting if painful.',
    precautions_hi: 'संतुलित वजन रखें, हल्का व्यायाम करें और दर्द होने पर गहरे बैठने से बचें।',
    icon: 'activity',
  },
  {
    record_key: 'disease-migraine',
    department_key: 'dept-neurology',
    name_en: 'Migraine',
    name_hi: 'माइग्रेन (अधकपारी)',
    description_en: 'Recurrent throbbing headache often accompanied by light or sound sensitivity.',
    description_hi:
      'बार-बार होने वाला तेज सिरदर्द जो अक्सर रोशनी या आवाज के प्रति संवेदनशीलता के साथ होता है।',
    symptoms_en: 'One-sided pulsing headache, nausea, and sensitivity to bright light or noise.',
    symptoms_hi: 'एक तरफ धड़कता हुआ सिरदर्द, जी मिचलाना और तेज रोशनी या शोर से परेशानी।',
    precautions_en:
      'Keep regular sleep/meal times, stay hydrated in Jaipur heat, and avoid known triggers.',
    precautions_hi: 'नियमित नींद और भोजन का समय रखें, पर्याप्त पानी पिएं और ट्रिगर्स से बचें।',
    icon: 'brain',
  },
  {
    record_key: 'disease-cataract',
    department_key: 'dept-ophthalmology',
    name_en: 'Cataract',
    name_hi: 'मोतियाबिंद',
    description_en: 'Clouding of the natural lens of the eye leading to blurred or dim vision.',
    description_hi: 'आंख के प्राकृतिक लेंस में धुंधलापन जिससे दृष्टि कमजोर या धुंधली हो जाती है।',
    symptoms_en: 'Cloudy vision, glare from headlights at night, and faded colors.',
    symptoms_hi: 'धुंधला दिखना, रात में रोशनी से चकाचौंध और रंगों का फीका दिखना।',
    precautions_en: 'Wear UV sunglasses outdoors, manage blood sugar, and get annual eye exams.',
    precautions_hi: 'धूप में यूवी चश्मा पहनें, शुगर नियंत्रित रखें और नियमित नेत्र जांच कराएं।',
    icon: 'eye',
  },
  {
    record_key: 'disease-gerd',
    department_key: 'dept-gastroenterology',
    name_en: 'Acid Reflux (GERD)',
    name_hi: 'एसिडिटी एवं गैस (जीईआरडी)',
    description_en: 'Stomach acid flowing back into the food pipe causing heartburn.',
    description_hi: 'पेट का एसिड भोजन नली में वापस आने से सीने में जलन और खट्टी डकार।',
    symptoms_en: 'Burning chest discomfort after meals, sour taste, and bloating.',
    symptoms_hi: 'भोजन के बाद सीने में जलन, खट्टा स्वाद और पेट फूलना।',
    precautions_en:
      'Eat smaller meals, avoid lying down immediately after dinner, and limit spicy/fried foods.',
    precautions_hi: 'कम मात्रा में भोजन करें, खाने के तुरंत बाद न लेटें और तला-भुना कम खाएं।',
    icon: 'pill',
  },
  {
    record_key: 'disease-eczema',
    department_key: 'dept-dermatology',
    name_en: 'Eczema & Skin Allergy',
    name_hi: 'एक्जिमा एवं त्वचा एलर्जी',
    description_en:
      'Dry, itchy, inflamed patches of skin triggered by weather, dust, or irritants.',
    description_hi: 'मौसम, धूल या एलर्जी के कारण त्वचा पर सूखापन, खुजली और लाल चकत्ते।',
    symptoms_en: 'Dryness, itching, redness, and rough skin patches.',
    symptoms_hi: 'त्वचा में सूखापन, तेज खुजली, लालिमा और खुरदुरे चकत्ते।',
    precautions_en:
      'Use mild fragrance-free moisturizer, wear breathable cotton, and avoid harsh soaps.',
    precautions_hi: 'हल्के मॉइस्चराइजर का उपयोग करें, सूती कपड़े पहनें और तेज साबुन से बचें।',
    icon: 'sparkles',
  },
  {
    record_key: 'disease-sinusitis',
    department_key: 'dept-ent',
    name_en: 'Sinusitis',
    name_hi: 'साइनस (साइनोसाइटिस)',
    description_en:
      'Inflammation of the nasal sinuses causing facial pressure and nasal congestion.',
    description_hi:
      'नाक के साइनस में सूजन जिससे चेहरे पर भारीपन और नाक बंद होने की समस्या होती है।',
    symptoms_en: 'Blocked nose, forehead or cheek pressure, headache, and thick nasal discharge.',
    symptoms_hi: 'नाक बंद होना, माथे या गालों में दबाव, सिरदर्द और नाक बहना।',
    precautions_en: 'Try steam inhalation, stay hydrated, and avoid dust exposure.',
    precautions_hi: 'भाप लें, पर्याप्त पानी पिएं और धूल से बचाव करें।',
    icon: 'ear',
  },
  {
    record_key: 'disease-pcos',
    department_key: 'dept-gynecology',
    name_en: 'PCOS (Polycystic Ovary Syndrome)',
    name_hi: 'पीसीओएस (हार्मोनल असंतुलन)',
    description_en:
      'Common hormonal condition affecting menstrual regularity and metabolic health.',
    description_hi:
      'हार्मोनल असंतुलन जो मासिक धर्म की अनियमितता और मेटाबॉलिज्म को प्रभावित करता है।',
    symptoms_en: 'Irregular periods, acne, weight changes, and fatigue.',
    symptoms_hi: 'अनियमित मासिक धर्म, मुंहासे, वजन में बदलाव और थकान।',
    precautions_en:
      'Regular brisk walking or yoga, balanced high-fiber meals, and timely gynecologist check-ups.',
    precautions_hi: 'नियमित टहलना या योग, संतुलित आहार और समय पर स्त्री रोग विशेषज्ञ से परामर्श।',
    icon: 'heart-handshake',
  },
  {
    record_key: 'disease-anemia',
    department_key: 'dept-oncology',
    name_en: 'Anemia & Blood Screening',
    name_hi: 'एनीमिया एवं रक्त जांच',
    description_en:
      'Low hemoglobin or red blood cell levels requiring dietary and medical evaluation.',
    description_hi:
      'शरीर में हीमोग्लोबिन या लाल रक्त कोशिकाओं की कमी जिसके लिए चिकित्सकीय जांच आवश्यक है।',
    symptoms_en: 'Persistent tiredness, pale skin, dizziness, and shortness of breath on exertion.',
    symptoms_hi: 'लगातार थकान, त्वचा का पीला पड़ना, चक्कर आना और मेहनत करने पर सांस फूलना।',
    precautions_en:
      'Eat iron-rich foods, get CBC blood tests done as advised, and consult a physician.',
    precautions_hi: 'आयरन युक्त आहार लें, डॉक्टर की सलाह से सीबीसी रक्त जांच कराएं।',
    icon: 'shield',
  },
] as const;

export const jaipurHospitals = [
  {
    record_key: 'hosp-sms-jaipur',
    name_en: 'Sawai Man Singh (SMS) Hospital',
    name_hi: 'सवाई मान सिंह (एसएमएस) अस्पताल',
    hospital_type: 'Government Tertiary Teaching Hospital',
    address_line1: 'Jawaharlal Nehru Marg, Ashok Nagar',
    address_line2: 'Near Narayan Singh Circle',
    landmark: 'Narayan Singh Circle',
    address_hi: 'जवाहरलाल नेहरू मार्ग, अशोक नगर, नारायण सिंह सर्किल के पास, जयपुर',
    pincode: '302004',
    phone_1: '01412562299',
    phone_2: '01412566378',
    website: 'https://medicaleducation.rajasthan.gov.in/smsjaipur',
    latitude: 26.9062,
    longitude: 75.8159,
    accepts_ayushman: true,
    accepts_janaadhaar: true,
    accepts_cghs: true,
    accepts_esic: true,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: true,
    is_24_7: true,
    cashless_schemes: ['Ayushman Bharat', 'RGHS', 'Chiranjeevi / Jan Aadhaar'],
    specialties: [
      'General Medicine',
      'Cardiology',
      'Neurology',
      'Orthopedics',
      'Oncology',
      'Pediatrics',
      'Emergency',
    ],
    summary_en:
      'Rajasthan’s largest government tertiary referral hospital with 24/7 trauma, emergency, super-specialty OPDs, and blood bank.',
    summary_hi:
      'राजस्थान का सबसे बड़ा सरकारी रेफरल अस्पताल, जहां 24/7 ट्रॉमा, आपातकालीन सेवाएं और सभी प्रमुख विशेषज्ञ विभाग उपलब्ध हैं।',
  },
  {
    record_key: 'hosp-fortis-jaipur',
    name_en: 'Fortis Escorts Hospital, Jaipur',
    name_hi: 'फोर्टिस एस्कॉर्ट्स अस्पताल, जयपुर',
    hospital_type: 'Multi-Specialty Private Hospital',
    address_line1: 'Jawaharlal Nehru Marg, Sector 5, Malviya Nagar',
    address_line2: 'Mata Colony',
    landmark: 'JLN Marg, Malviya Nagar',
    address_hi: 'जवाहरलाल नेहरू मार्ग, सेक्टर 5, मालवीय नगर, जयपुर',
    pincode: '302017',
    phone_1: '01412547000',
    phone_2: '01412547009',
    website: 'https://www.fortishealthcare.com/hospitals/jaipur',
    latitude: 26.8466,
    longitude: 75.8037,
    accepts_ayushman: false,
    accepts_janaadhaar: false,
    accepts_cghs: true,
    accepts_esic: false,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: true,
    is_24_7: true,
    cashless_schemes: ['RGHS', 'CGHS', 'Major TPA Insurance'],
    specialties: [
      'Cardiology',
      'Neurology',
      'Orthopedics',
      'Oncology',
      'Gastroenterology',
      'Emergency',
    ],
    summary_en:
      'NABH-accredited multi-specialty tertiary care hospital on JLN Marg with 24/7 cardiac & trauma emergency.',
    summary_hi:
      'जेएलएन मार्ग पर एनएबीएच मान्यता प्राप्त मल्टी-स्पेशलिटी अस्पताल, 24/7 हृदय और आपातकालीन देखभाल के साथ।',
  },
  {
    record_key: 'hosp-ehcc-jaipur',
    name_en: 'Eternal Hospital (EHCC)',
    name_hi: 'इटरनल अस्पताल (ईएचसीसी), जयपुर',
    hospital_type: 'Multi-Specialty Private Hospital',
    address_line1: '3A, Jagatpura Road',
    address_line2: 'Near Jawahar Circle',
    landmark: 'Jawahar Circle',
    address_hi: '3ए, जगतपुरा रोड, जवाहर सर्किल के पास, जयपुर',
    pincode: '302017',
    phone_1: '01415174000',
    phone_2: '01414954000',
    website: 'https://www.eternalhospital.com',
    latitude: 26.8414,
    longitude: 75.8007,
    accepts_ayushman: false,
    accepts_janaadhaar: false,
    accepts_cghs: true,
    accepts_esic: false,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: true,
    is_24_7: true,
    cashless_schemes: ['RGHS', 'CGHS', 'Major TPA Insurance'],
    specialties: [
      'Cardiology',
      'Neurology',
      'Orthopedics',
      'Pulmonology',
      'Gastroenterology',
      'Emergency',
    ],
    summary_en:
      'Tertiary care hospital near Jawahar Circle specializing in cardiac sciences, neurology, orthopedics, and critical care.',
    summary_hi:
      'जवाहर सर्किल के पास स्थित मल्टी-स्पेशलिटी अस्पताल, हृदय, न्यूरोलॉजी और क्रिटिकल केयर सेवाओं के लिए प्रसिद्ध।',
  },
  {
    record_key: 'hosp-sdmh-jaipur',
    name_en: 'Santokba Durlabhji Memorial Hospital (SDMH)',
    name_hi: 'संतोकबा दुर्लभजी मेमोरियल अस्पताल (एसडीएमएच)',
    hospital_type: 'Trust Multi-Specialty Hospital',
    address_line1: 'Bhawani Singh Marg',
    address_line2: 'Near Rambagh Circle',
    landmark: 'Rambagh Circle',
    address_hi: 'भवानी सिंह मार्ग, रामबाग सर्किल के पास, जयपुर',
    pincode: '302015',
    phone_1: '01413524444',
    phone_2: '01412566251',
    website: 'https://sdmh.in',
    latitude: 26.8982,
    longitude: 75.8087,
    accepts_ayushman: true,
    accepts_janaadhaar: true,
    accepts_cghs: true,
    accepts_esic: true,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: true,
    is_24_7: true,
    cashless_schemes: ['Ayushman Bharat', 'RGHS', 'CGHS', 'ESIC'],
    specialties: [
      'General Medicine',
      'Cardiology',
      'Pediatrics',
      'Gynecology & Obstetrics',
      'Ophthalmology',
      'ENT',
      'Oncology',
    ],
    summary_en:
      'Trusted charitable multi-specialty hospital near Rambagh Circle with 24/7 emergency and blood bank.',
    summary_hi:
      'रामबाग सर्किल के पास विश्वसनीय ट्रस्ट मल्टी-स्पेशलिटी अस्पताल, 24/7 आपातकालीन और ब्लड बैंक सुविधाओं के साथ।',
  },
  {
    record_key: 'hosp-narayana-jaipur',
    name_en: 'Narayana Multispeciality Hospital, Jaipur',
    name_hi: 'नारायणा मल्टीस्पेशलिटी अस्पताल, जयपुर',
    hospital_type: 'Multi-Specialty Private Hospital',
    address_line1: 'Sector 28, Kumbha Marg, Pratap Nagar',
    address_line2: 'Sanganer',
    landmark: 'Kumbha Marg, Pratap Nagar',
    address_hi: 'सेक्टर 28, कुंभा मार्ग, प्रताप नगर, सांगानेर, जयपुर',
    pincode: '302033',
    phone_1: '08067506880',
    phone_2: '08069266140',
    website: 'https://www.narayanahealth.org/hospitals/jaipur',
    latitude: 26.8035,
    longitude: 75.8168,
    accepts_ayushman: true,
    accepts_janaadhaar: true,
    accepts_cghs: true,
    accepts_esic: true,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: true,
    is_24_7: true,
    cashless_schemes: ['Ayushman Bharat', 'RGHS', 'CGHS', 'ESIC'],
    specialties: [
      'Cardiology',
      'Orthopedics',
      'Neurology',
      'Oncology',
      'Gynecology & Obstetrics',
      'Pediatrics',
    ],
    summary_en:
      'NABH-accredited multi-specialty hospital in Pratap Nagar offering 24/7 emergency, cardiac, and surgical care.',
    summary_hi:
      'प्रताप नगर में एनएबीएच मान्यता प्राप्त मल्टी-स्पेशलिटी अस्पताल, 24/7 आपातकालीन और हृदय देखभाल के साथ।',
  },
  {
    record_key: 'hosp-manipal-jaipur',
    name_en: 'Manipal Hospital, Jaipur',
    name_hi: 'मणिपाल अस्पताल, जयपुर',
    hospital_type: 'Multi-Specialty Private Hospital',
    address_line1: 'Sector 5, Main Sikar Road',
    address_line2: 'Vidyadhar Nagar',
    landmark: 'Sikar Road, Vidyadhar Nagar',
    address_hi: 'सेक्टर 5, मुख्य सीकर रोड, विद्याधर नगर, जयपुर',
    pincode: '302039',
    phone_1: '09116656540',
    phone_2: null,
    website: 'https://www.manipalhospitals.com',
    latitude: 26.9685,
    longitude: 75.7745,
    accepts_ayushman: false,
    accepts_janaadhaar: false,
    accepts_cghs: true,
    accepts_esic: false,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: true,
    is_24_7: true,
    cashless_schemes: ['RGHS', 'CGHS', 'Major TPA Insurance'],
    specialties: [
      'General Medicine',
      'Cardiology',
      'Orthopedics',
      'Neurology',
      'Dermatology',
      'Pulmonology',
    ],
    summary_en:
      'Multi-specialty hospital serving North Jaipur (Vidyadhar Nagar / Sikar Road) with 24/7 emergency and ICU care.',
    summary_hi:
      'विद्याधर नगर और सीकर रोड क्षेत्र में 24/7 आपातकालीन और आईसीयू सुविधाओं वाला मल्टी-स्पेशलिटी अस्पताल।',
  },
  {
    record_key: 'hosp-mgmch-sitapura',
    name_en: 'Mahatma Gandhi Hospital, Sitapura',
    name_hi: 'महात्मा गांधी अस्पताल, सीतापुरा',
    hospital_type: 'Medical College Teaching Hospital',
    address_line1: 'RIICO Institutional Area, Sitapura',
    address_line2: 'Tonk Road',
    landmark: 'Sitapura Industrial Area',
    address_hi: 'रीको इंस्टीट्यूशनल एरिया, सीतापुरा, टोंक रोड, जयपुर',
    pincode: '302022',
    phone_1: '01412771002',
    phone_2: '01412770798',
    website: 'https://www.mgmch.org',
    latitude: 26.7689,
    longitude: 75.8535,
    accepts_ayushman: true,
    accepts_janaadhaar: true,
    accepts_cghs: true,
    accepts_esic: true,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: true,
    is_24_7: true,
    cashless_schemes: ['Ayushman Bharat', 'RGHS', 'Chiranjeevi / Jan Aadhaar', 'ESIC'],
    specialties: [
      'General Medicine',
      'Cardiology',
      'Orthopedics',
      'Pediatrics',
      'Gynecology & Obstetrics',
      'Oncology',
    ],
    summary_en:
      'Large medical college teaching hospital in Sitapura providing 24/7 emergency, super-specialty, and transplant care.',
    summary_hi:
      'सीतापुरा में स्थित मेडिकल कॉलेज एवं सुपर-स्पेशलिटी अस्पताल, 24/7 आपातकालीन सेवाओं के साथ।',
  },
  {
    record_key: 'hosp-ck-birla-jaipur',
    name_en: 'CK Birla Hospital (Rukmani Birla Hospital)',
    name_hi: 'सीके बिड़ला अस्पताल (रुक्मणि बिड़ला), जयपुर',
    hospital_type: 'Multi-Specialty Private Hospital',
    address_line1: 'Gopalpura Bypass Road, Shanti Nagar',
    address_line2: 'Near Triveni Flyover, Gopal Pura Mode',
    landmark: 'Triveni Flyover',
    address_hi: 'गोपालपुरा बाईपास रोड, त्रिवेणी फ्लाईओवर के पास, जयपुर',
    pincode: '302018',
    phone_1: '07412890005',
    phone_2: '07340054470',
    website: 'https://ckbirlahospitals.com',
    latitude: 26.8669,
    longitude: 75.7867,
    accepts_ayushman: false,
    accepts_janaadhaar: false,
    accepts_cghs: true,
    accepts_esic: false,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: true,
    is_24_7: true,
    cashless_schemes: ['RGHS', 'CGHS', 'Major TPA Insurance'],
    specialties: [
      'Cardiology',
      'Orthopedics',
      'Gynecology & Obstetrics',
      'Pediatrics',
      'Neurology',
      'ENT',
    ],
    summary_en:
      'NABH-accredited multi-specialty hospital on Gopalpura Bypass with 24/7 emergency and critical care.',
    summary_hi:
      'गोपालपुरा बाईपास पर स्थित एनएबीएच मान्यता प्राप्त मल्टी-स्पेशलिटी अस्पताल, 24/7 आपातकालीन सेवाओं सहित।',
  },
  {
    record_key: 'hosp-apex-jaipur',
    name_en: 'Apex Hospital, Malviya Nagar',
    name_hi: 'एपेक्स अस्पताल, मालवीय नगर',
    hospital_type: 'Multi-Specialty Private Hospital',
    address_line1: 'SP-4 & 6, Central Road, Malviya Nagar Industrial Area',
    address_line2: 'Malviya Nagar',
    landmark: 'Malviya Nagar Industrial Area',
    address_hi: 'एसपी-4 एवं 6, सेंट्रल रोड, मालवीय नगर इंडस्ट्रियल एरिया, जयपुर',
    pincode: '302017',
    phone_1: '01414101111',
    phone_2: '09829030011',
    website: 'https://apexhospitals.com',
    latitude: 26.8543,
    longitude: 75.8224,
    accepts_ayushman: true,
    accepts_janaadhaar: true,
    accepts_cghs: true,
    accepts_esic: true,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: true,
    is_24_7: true,
    cashless_schemes: ['Ayushman Bharat', 'RGHS', 'CGHS', 'ESIC'],
    specialties: [
      'General Medicine',
      'Cardiology',
      'Orthopedics',
      'Oncology',
      'Pulmonology',
      'Emergency',
    ],
    summary_en:
      'Multi-specialty hospital in Malviya Nagar with 24/7 emergency, ICU, and blood bank.',
    summary_hi:
      'मालवीय नगर में स्थित मल्टी-स्पेशलिटी अस्पताल, 24/7 आपातकालीन, आईसीयू और ब्लड बैंक सुविधाओं के साथ।',
  },
  {
    record_key: 'hosp-metro-mas-jaipur',
    name_en: 'Metro MAS Hospital, Mansarovar',
    name_hi: 'मेट्रो एमएएस अस्पताल, मानसरोवर',
    hospital_type: 'Multi-Specialty Private Hospital',
    address_line1: 'Shipra Path, Near Technology Park',
    address_line2: 'Shanthi Nagar, Mansarovar',
    landmark: 'Technology Park, Mansarovar',
    address_hi: 'शिपरा पथ, टेक्नोलॉजी पार्क के पास, मानसरोवर, जयपुर',
    pincode: '302020',
    phone_1: '01416661234',
    phone_2: '01412786001',
    website: 'https://www.metrohospitals.com',
    latitude: 26.8531,
    longitude: 75.7689,
    accepts_ayushman: false,
    accepts_janaadhaar: false,
    accepts_cghs: true,
    accepts_esic: true,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: true,
    is_24_7: true,
    cashless_schemes: ['RGHS', 'CGHS', 'ESIC', 'Major TPA Insurance'],
    specialties: [
      'Cardiology',
      'Orthopedics',
      'Neurology',
      'General Medicine',
      'Pulmonology',
      'Emergency',
    ],
    summary_en:
      'Multi-specialty heart and critical-care hospital serving Mansarovar with 24/7 emergency services.',
    summary_hi:
      'मानसरोवर क्षेत्र में 24/7 आपातकालीन और हृदय देखभाल सेवाओं वाला मल्टी-स्पेशलिटी अस्पताल।',
  },
  {
    record_key: 'hosp-rungta-jaipur',
    name_en: 'Rungta Hospital, Malviya Nagar',
    name_hi: 'रुंगटा अस्पताल, मालवीय नगर',
    hospital_type: 'Multi-Specialty Private Hospital',
    address_line1: 'Calgiri Road, Near Police Station',
    address_line2: 'Jhalana Gram, Malviya Nagar',
    landmark: 'Calgiri Road',
    address_hi: 'कालगिरी रोड, पुलिस स्टेशन के पास, मालवीय नगर, जयपुर',
    pincode: '302017',
    phone_1: '08955000333',
    phone_2: '01414039995',
    website: 'https://rungtahospital.com',
    latitude: 26.8595,
    longitude: 75.8172,
    accepts_ayushman: true,
    accepts_janaadhaar: true,
    accepts_cghs: true,
    accepts_esic: true,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: true,
    is_24_7: true,
    cashless_schemes: ['Ayushman Bharat', 'RGHS', 'CGHS', 'ESIC'],
    specialties: [
      'General Medicine',
      'Pediatrics',
      'Gynecology & Obstetrics',
      'Orthopedics',
      'ENT',
      'Emergency',
    ],
    summary_en:
      'Multi-specialty hospital on Calgiri Road, Malviya Nagar with 24/7 emergency and maternal-child care.',
    summary_hi: 'मालवीय नगर में कालगिरी रोड पर 24/7 आपातकालीन और मातृ-शिशु देखभाल वाला अस्पताल।',
  },
  {
    record_key: 'hosp-soni-jaipur',
    name_en: 'Soni Hospital, JLN Marg',
    name_hi: 'सोनी अस्पताल, जेएलएन मार्ग',
    hospital_type: 'Multi-Specialty Private Hospital',
    address_line1: '38, Kanota Bagh, Jawaharlal Nehru Marg',
    address_line2: 'Near Devipath, Rambagh',
    landmark: 'Kanota Bagh, JLN Marg',
    address_hi: '38, कानोता बाग, जेएलएन मार्ग, रामबाग के पास, जयपुर',
    pincode: '302004',
    phone_1: '01415163700',
    phone_2: '09001669977',
    website: 'https://www.sonihospitals.com',
    latitude: 26.8935,
    longitude: 75.8129,
    accepts_ayushman: true,
    accepts_janaadhaar: true,
    accepts_cghs: true,
    accepts_esic: true,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: true,
    is_24_7: true,
    cashless_schemes: ['Ayushman Bharat', 'RGHS', 'CGHS', 'ESIC'],
    specialties: [
      'Cardiology',
      'General Medicine',
      'Orthopedics',
      'Neurology',
      'Gastroenterology',
      'Emergency',
    ],
    summary_en:
      'Established multi-specialty hospital on JLN Marg with 24/7 emergency, ICU, and surgical care.',
    summary_hi:
      'जेएलएन मार्ग पर स्थित प्रमुख मल्टी-स्पेशलिटी अस्पताल, 24/7 आपातकालीन और आईसीयू सुविधाओं के साथ।',
  },
  {
    record_key: 'hosp-jaipuria-jaipur',
    name_en: 'RDBP Jaipuria Hospital',
    name_hi: 'आरडीबीपी जयपुरिया अस्पताल',
    hospital_type: 'Government Teaching Hospital',
    address_line1: 'Hospital Road, Milap Nagar',
    address_line2: 'Off Tonk Road',
    landmark: 'Milap Nagar',
    address_hi: 'हॉस्पिटल रोड, मिलाप नगर, टोंक रोड के पास, जयपुर',
    pincode: '302018',
    phone_1: '01412552034',
    phone_2: null,
    website: 'https://ruhscms.org',
    latitude: 26.8511,
    longitude: 75.7982,
    accepts_ayushman: true,
    accepts_janaadhaar: true,
    accepts_cghs: true,
    accepts_esic: true,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: false,
    is_24_7: true,
    cashless_schemes: ['Ayushman Bharat', 'RGHS', 'Chiranjeevi / Jan Aadhaar'],
    specialties: [
      'General Medicine',
      'Orthopedics',
      'Pediatrics',
      'Gynecology & Obstetrics',
      'Ophthalmology',
      'ENT',
    ],
    summary_en:
      'Government teaching hospital affiliated with RUHS serving South Jaipur with 24/7 emergency and blood bank.',
    summary_hi:
      'आरयूएचएस से संबद्ध सरकारी शिक्षण अस्पताल, दक्षिण जयपुर में 24/7 आपातकालीन और ब्लड बैंक के साथ।',
  },
  {
    record_key: 'hosp-jklon-jaipur',
    name_en: 'J. K. Lon Hospital (Pediatric)',
    name_hi: 'जे. के. लोन शिशु अस्पताल',
    hospital_type: 'Government Pediatric Hospital',
    address_line1: 'Jawaharlal Nehru Marg, Near Trimurti Circle',
    address_line2: 'Gangawal Park, Adarsh Nagar',
    landmark: 'Trimurti Circle, JLN Marg',
    address_hi: 'जेएलएन मार्ग, त्रिमूर्ति सर्किल के पास, आदर्श नगर, जयपुर',
    pincode: '302004',
    phone_1: '01412619827',
    phone_2: null,
    website: 'https://medicaleducation.rajasthan.gov.in/smsjaipur',
    latitude: 26.9012,
    longitude: 75.8195,
    accepts_ayushman: true,
    accepts_janaadhaar: true,
    accepts_cghs: true,
    accepts_esic: true,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: false,
    is_24_7: true,
    cashless_schemes: ['Ayushman Bharat', 'RGHS', 'Chiranjeevi / Jan Aadhaar'],
    specialties: ['Pediatrics', 'Emergency'],
    summary_en:
      'Rajasthan’s premier government children’s hospital with 24/7 NICU, PICU, and pediatric emergency care.',
    summary_hi:
      'राजस्थान का प्रमुख सरकारी बाल चिकित्सालय, 24/7 एनआईसीयू, पीआईसीयू और शिशु आपातकालीन देखभाल के साथ।',
  },
  {
    record_key: 'hosp-shalby-jaipur',
    name_en: 'Shalby Multi-Specialty Hospital, Vaishali Nagar',
    name_hi: 'शैल्बी मल्टी-स्पेशलिटी अस्पताल, वैशाली नगर',
    hospital_type: 'Multi-Specialty Private Hospital',
    address_line1: 'Chitrakoot, Sector No. 3, Near Gandhi Path',
    address_line2: '200 Feet Bypass Road, Vaishali Nagar',
    landmark: 'Gandhi Path, Vaishali Nagar',
    address_hi: 'चित्रकूट, सेक्टर 3, गांधी पथ के पास, वैशाली नगर, जयपुर',
    pincode: '302021',
    phone_1: '01417123889',
    phone_2: '09057901410',
    website: 'https://www.shalby.org',
    latitude: 26.8998,
    longitude: 75.7364,
    accepts_ayushman: true,
    accepts_janaadhaar: true,
    accepts_cghs: true,
    accepts_esic: true,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: true,
    is_24_7: true,
    cashless_schemes: ['Ayushman Bharat', 'RGHS', 'CGHS', 'ESIC'],
    specialties: [
      'Orthopedics',
      'Cardiology',
      'Neurology',
      'Oncology',
      'General Medicine',
      'Emergency',
    ],
    summary_en:
      'Multi-specialty hospital in West Jaipur (Vaishali Nagar) known for joint replacement, cardiac, and emergency care.',
    summary_hi:
      'वैशाली नगर, पश्चिम जयपुर में स्थित मल्टी-स्पेशलिटी अस्पताल, जॉइंट रिप्लेसमेंट, हृदय और आपातकालीन सेवाओं के लिए प्रसिद्ध।',
  },
  {
    record_key: 'hosp-jnu-jaipur',
    name_en: 'JNU Hospital, Jagatpura',
    name_hi: 'जेएनयू अस्पताल, जगतपुरा',
    hospital_type: 'Medical College Teaching Hospital',
    address_line1: 'Jaipur-Agra Bypass, Near New RTO Office',
    address_line2: 'Jagatpura',
    landmark: 'New RTO Office, Jagatpura',
    address_hi: 'जयपुर-आगरा बाईपास, नए आरटीओ ऑफिस के पास, जगतपुरा, जयपुर',
    pincode: '302017',
    phone_1: '01413119000',
    phone_2: '01417199000',
    website: 'https://www.jnuhealthcare.com',
    latitude: 26.8479,
    longitude: 75.8622,
    accepts_ayushman: true,
    accepts_janaadhaar: true,
    accepts_cghs: true,
    accepts_esic: true,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: true,
    is_24_7: true,
    cashless_schemes: ['Ayushman Bharat', 'RGHS', 'CGHS', 'ESIC'],
    specialties: [
      'General Medicine',
      'Cardiology',
      'Orthopedics',
      'Pediatrics',
      'Gynecology & Obstetrics',
      'Emergency',
    ],
    summary_en:
      'Teaching hospital in East Jaipur (Jagatpura) offering 24/7 emergency, ICU, and multi-specialty services.',
    summary_hi:
      'जगतपुरा, पूर्वी जयपुर में स्थित मेडिकल कॉलेज अस्पताल, 24/7 आपातकालीन और आईसीयू सुविधाओं के साथ।',
  },
  {
    record_key: 'hosp-monilek-jaipur',
    name_en: 'Monilek Hospital & Research Centre',
    name_hi: 'मोनीलेक अस्पताल एवं रिसर्च सेंटर',
    hospital_type: 'Multi-Specialty Private Hospital',
    address_line1: 'Monilek Marg, Sector 4',
    address_line2: 'Jawahar Nagar',
    landmark: 'Sector 4, Jawahar Nagar',
    address_hi: 'मोनीलेक मार्ग, सेक्टर 4, जवाहर नगर, जयपुर',
    pincode: '302004',
    phone_1: '01412651393',
    phone_2: '07221000123',
    website: 'https://monilekhospital.com',
    latitude: 26.8902,
    longitude: 75.8336,
    accepts_ayushman: false,
    accepts_janaadhaar: false,
    accepts_cghs: true,
    accepts_esic: false,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: true,
    is_24_7: true,
    cashless_schemes: ['RGHS', 'CGHS', 'Major TPA Insurance'],
    specialties: [
      'General Medicine',
      'Cardiology',
      'Orthopedics',
      'Gynecology & Obstetrics',
      'Emergency',
    ],
    summary_en:
      'NABH-accredited multi-specialty hospital in Jawahar Nagar with 24/7 emergency and nephrology/renal care.',
    summary_hi:
      'जवाहर नगर में एनएबीएच मान्यता प्राप्त मल्टी-स्पेशलिटी अस्पताल, 24/7 आपातकालीन सेवाओं के साथ।',
  },
  {
    record_key: 'hosp-bhandari-jaipur',
    name_en: 'Bhandari Hospital & Research Centre',
    name_hi: 'भंडारी अस्पताल एवं रिसर्च सेंटर',
    hospital_type: 'Multi-Specialty Private Hospital',
    address_line1: '138-A, Vasundhara Colony, Gopalpura Bypass',
    address_line2: 'Tonk Road',
    landmark: 'Gopalpura Bypass, Tonk Road',
    address_hi: '138-ए, वसुंधरा कॉलोनी, गोपालपुरा बाईपास, टोंक रोड, जयपुर',
    pincode: '302018',
    phone_1: '01412703851',
    phone_2: '09660006228',
    website: 'https://www.bhandarihospital.net',
    latitude: 26.8634,
    longitude: 75.7921,
    accepts_ayushman: false,
    accepts_janaadhaar: false,
    accepts_cghs: true,
    accepts_esic: false,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: true,
    is_24_7: true,
    cashless_schemes: ['RGHS', 'CGHS', 'Major TPA Insurance'],
    specialties: [
      'General Medicine',
      'Orthopedics',
      'Gynecology & Obstetrics',
      'Gastroenterology',
      'Emergency',
    ],
    summary_en:
      'Multi-specialty surgical and medical hospital on Gopalpura Bypass / Tonk Road with 24/7 emergency.',
    summary_hi:
      'गोपालपुरा बाईपास / टोंक रोड पर स्थित मल्टी-स्पेशलिटी अस्पताल, 24/7 आपातकालीन देखभाल के साथ।',
  },
  {
    record_key: 'hosp-kanwatia-jaipur',
    name_en: 'Kanwatia Hospital, Shastri Nagar',
    name_hi: 'कांवटिया अस्पताल, शास्त्री नगर',
    hospital_type: 'Government District Hospital',
    address_line1: 'Near Kanwatia Circle, 90 Feet Road',
    address_line2: 'Shastri Nagar',
    landmark: 'Kanwatia Circle',
    address_hi: 'कांवटिया सर्किल के पास, 90 फीट रोड, शास्त्री नगर, जयपुर',
    pincode: '302016',
    phone_1: '01412560291',
    phone_2: null,
    website: 'https://medicaleducation.rajasthan.gov.in',
    latitude: 26.9428,
    longitude: 75.7985,
    accepts_ayushman: true,
    accepts_janaadhaar: true,
    accepts_cghs: true,
    accepts_esic: true,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: false,
    is_24_7: true,
    cashless_schemes: ['Ayushman Bharat', 'RGHS', 'Chiranjeevi / Jan Aadhaar'],
    specialties: [
      'General Medicine',
      'Pediatrics',
      'Gynecology & Obstetrics',
      'Orthopedics',
      'Ophthalmology',
      'Emergency',
    ],
    summary_en:
      'Government hospital serving Shastri Nagar, Vidyadhar Nagar, and Jhotwara with 24/7 emergency.',
    summary_hi:
      'शास्त्री नगर, विद्याधर नगर और झोटवाड़ा क्षेत्र की सेवा करने वाला सरकारी अस्पताल, 24/7 आपातकालीन सेवाओं सहित।',
  },
  {
    record_key: 'hosp-zanana-jaipur',
    name_en: 'Zanana Hospital, Chandpole',
    name_hi: 'जनाना अस्पताल, चांदपोल',
    hospital_type: 'Government Women & Maternity Hospital',
    address_line1: 'Station Road, Near Chandpole Gate',
    address_line2: 'Reserve Police Line, Sindhi Camp',
    landmark: 'Chandpole Gate',
    address_hi: 'स्टेशन रोड, चांदपोल गेट के पास, सिंधी कैंप, जयपुर',
    pincode: '302006',
    phone_1: '01412378721',
    phone_2: null,
    website: 'https://medicaleducation.rajasthan.gov.in/smsjaipur',
    latitude: 26.9239,
    longitude: 75.8027,
    accepts_ayushman: true,
    accepts_janaadhaar: true,
    accepts_cghs: true,
    accepts_esic: true,
    rgahs_approved: true,
    is_cashless: true,
    nabh_accredited: false,
    is_24_7: true,
    cashless_schemes: ['Ayushman Bharat', 'RGHS', 'Chiranjeevi / Jan Aadhaar'],
    specialties: ['Gynecology & Obstetrics', 'Pediatrics', 'Emergency'],
    summary_en:
      'Dedicated government maternity, obstetrics, and women’s specialty hospital near Chandpole Gate.',
    summary_hi: 'चांदपोल गेट के पास स्थित प्रमुख सरकारी महिला एवं प्रसूति रोग अस्पताल।',
  },
] as const;

const allBloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const jaipurBloodBanks = [
  {
    record_key: 'bb-sms-jaipur',
    name_en: 'SMS Hospital Blood Bank',
    name_hi: 'एसएमएस अस्पताल ब्लड बैंक',
    pincode: '302004',
    landmark: 'Narayan Singh Circle',
    address_en: 'Jawaharlal Nehru Marg, Ashok Nagar, Near Narayan Singh Circle, Jaipur',
    address_hi: 'जवाहरलाल नेहरू मार्ग, अशोक नगर, नारायण सिंह सर्किल के पास, जयपुर',
    phone: '01412562299',
    emergency_phone: '01412566378',
    website: 'https://medicaleducation.rajasthan.gov.in/smsjaipur',
    is_24_7: true,
    is_government: true,
    component_facility: true,
    apheresis_facility: true,
    available_blood_groups: allBloodGroups,
    latitude: 26.9062,
    longitude: 75.8159,
  },
  {
    record_key: 'bb-sdmh-jaipur',
    name_en: 'Santokba Durlabhji Memorial Hospital Blood Bank',
    name_hi: 'संतोकबा दुर्लभजी मेमोरियल अस्पताल ब्लड बैंक',
    pincode: '302015',
    landmark: 'Rambagh Circle',
    address_en: 'Bhawani Singh Marg, Near Rambagh Circle, Jaipur',
    address_hi: 'भवानी सिंह मार्ग, रामबाग सर्किल के पास, जयपुर',
    phone: '01413524444',
    emergency_phone: '01412566251',
    website: 'https://sdmh.in',
    is_24_7: true,
    is_government: false,
    component_facility: true,
    apheresis_facility: true,
    available_blood_groups: allBloodGroups,
    latitude: 26.8982,
    longitude: 75.8087,
  },
  {
    record_key: 'bb-swasthya-kalyan-milap',
    name_en: 'Swasthya Kalyan Blood Bank (Milap Nagar)',
    name_hi: 'स्वास्थ्य कल्याण ब्लड बैंक (मिलाप नगर)',
    pincode: '302018',
    landmark: 'Near Jaipuria Hospital / Durgapura',
    address_en: '125, Milap Nagar, Tonk Road, Jaipur',
    address_hi: '125, मिलाप नगर, टोंक रोड, जयपुर',
    phone: '01412721771',
    emergency_phone: '01412545293',
    website: 'https://www.swasthyakalyan.com',
    is_24_7: true,
    is_government: false,
    component_facility: true,
    apheresis_facility: true,
    available_blood_groups: allBloodGroups,
    latitude: 26.8495,
    longitude: 75.7963,
  },
  {
    record_key: 'bb-agrasen-swasthya-kalyan',
    name_en: 'Agrasen Swasthya Kalyan Blood Bank',
    name_hi: 'अग्रसेन स्वास्थ्य कल्याण ब्लड बैंक',
    pincode: '302023',
    landmark: 'Sector 7, Vidyadhar Nagar',
    address_en: 'Maharaja Agrasen Hospital, Sector 7, Vidyadhar Nagar, Jaipur',
    address_hi: 'महाराजा अग्रसेन अस्पताल, सेक्टर 7, विद्याधर नगर, जयपुर',
    phone: '01412335569',
    emergency_phone: null,
    website: 'https://www.swasthyakalyan.com',
    is_24_7: true,
    is_government: false,
    component_facility: true,
    apheresis_facility: false,
    available_blood_groups: allBloodGroups,
    latitude: 26.9605,
    longitude: 75.7782,
  },
  {
    record_key: 'bb-apex-swasthya-kalyan',
    name_en: 'Apex Swasthya Kalyan Blood Bank',
    name_hi: 'एपेक्स स्वास्थ्य कल्याण ब्लड बैंक',
    pincode: '302017',
    landmark: 'Malviya Nagar Industrial Area',
    address_en: 'Apex Hospital, SP-4 & 6, Malviya Nagar Industrial Area, Jaipur',
    address_hi: 'एपेक्स अस्पताल, एसपी-4 और 6, मालवीय नगर इंडस्ट्रियल एरिया, जयपुर',
    phone: '01412751870',
    emergency_phone: '01414101111',
    website: 'https://www.swasthyakalyan.com',
    is_24_7: true,
    is_government: false,
    component_facility: true,
    apheresis_facility: true,
    available_blood_groups: allBloodGroups,
    latitude: 26.8543,
    longitude: 75.8224,
  },
  {
    record_key: 'bb-bmchrc-jaipur',
    name_en: 'Bhagwan Mahaveer Cancer Hospital Blood Bank',
    name_hi: 'भगवान महावीर कैंसर अस्पताल ब्लड बैंक',
    pincode: '302017',
    landmark: 'Near Saras Sankul, Bajaj Nagar',
    address_en: 'Jawahar Lal Nehru Marg, Bajaj Nagar, Jaipur',
    address_hi: 'जवाहर लाल नेहरू मार्ग, बजाज नगर, जयपुर',
    phone: '01412700107',
    emergency_phone: '09414273735',
    website: 'https://www.bmchrc.org',
    is_24_7: true,
    is_government: false,
    component_facility: true,
    apheresis_facility: true,
    available_blood_groups: allBloodGroups,
    latitude: 26.8726,
    longitude: 75.8124,
  },
  {
    record_key: 'bb-red-cross-jaipur',
    name_en: 'Indian Red Cross Society Blood Bank, Jaipur',
    name_hi: 'इंडियन रेड क्रॉस सोसाइटी ब्लड बैंक, जयपुर',
    pincode: '302003',
    landmark: 'Near Mahila Chikitsalaya, Sanganeri Gate',
    address_en: 'Sanganeri Gate, Near Mahila Chikitsalaya, Jaipur',
    address_hi: 'सांगानेरी गेट, महिला चिकित्सालय के पास, जयपुर',
    phone: '01412608716',
    emergency_phone: '01412613815',
    website: 'https://www.indianredcross.org',
    is_24_7: true,
    is_government: false,
    component_facility: true,
    apheresis_facility: false,
    available_blood_groups: allBloodGroups,
    latitude: 26.9154,
    longitude: 75.8229,
  },
  {
    record_key: 'bb-mgmch-sitapura',
    name_en: 'Mahatma Gandhi Hospital Blood Bank, Sitapura',
    name_hi: 'महात्मा गांधी अस्पताल ब्लड बैंक, सीतापुरा',
    pincode: '302022',
    landmark: 'RIICO Institutional Area, Sitapura',
    address_en: 'RIICO Institutional Area, Sitapura, Tonk Road, Jaipur',
    address_hi: 'रीको इंस्टीट्यूशनल एरिया, सीतापुरा, टोंक रोड, जयपुर',
    phone: '01412771777',
    emergency_phone: '01412771001',
    website: 'https://www.mgmch.org',
    is_24_7: true,
    is_government: false,
    component_facility: true,
    apheresis_facility: true,
    available_blood_groups: allBloodGroups,
    latitude: 26.7689,
    longitude: 75.8535,
  },
  {
    record_key: 'bb-fortis-jaipur',
    name_en: 'Fortis Escorts Hospital Blood Bank, Jaipur',
    name_hi: 'फोर्टिस एस्कॉर्ट्स अस्पताल ब्लड बैंक, जयपुर',
    pincode: '302017',
    landmark: 'JLN Marg, Malviya Nagar',
    address_en: 'Jawaharlal Nehru Marg, Sector 5, Malviya Nagar, Jaipur',
    address_hi: 'जवाहरलाल नेहरू मार्ग, सेक्टर 5, मालवीय नगर, जयपुर',
    phone: '01412547000',
    emergency_phone: '01412547009',
    website: 'https://www.fortishealthcare.com/hospitals/jaipur',
    is_24_7: true,
    is_government: false,
    component_facility: true,
    apheresis_facility: true,
    available_blood_groups: allBloodGroups,
    latitude: 26.8466,
    longitude: 75.8037,
  },
  {
    record_key: 'bb-jaipuria-jaipur',
    name_en: 'RDBP Jaipuria Hospital Blood Bank',
    name_hi: 'आरडीबीपी जयपुरिया अस्पताल ब्लड बैंक',
    pincode: '302018',
    landmark: 'Milap Nagar, Off Tonk Road',
    address_en: 'Hospital Road, Milap Nagar, Jaipur',
    address_hi: 'हॉस्पिटल रोड, मिलाप नगर, जयपुर',
    phone: '01412552034',
    emergency_phone: null,
    website: 'https://ruhscms.org',
    is_24_7: true,
    is_government: true,
    component_facility: true,
    apheresis_facility: false,
    available_blood_groups: allBloodGroups,
    latitude: 26.8511,
    longitude: 75.7982,
  },
  {
    record_key: 'bb-narayana-jaipur',
    name_en: 'Narayana Multispeciality Hospital Blood Bank, Jaipur',
    name_hi: 'नारायणा मल्टीस्पेशलिटी अस्पताल ब्लड बैंक, जयपुर',
    pincode: '302033',
    landmark: 'Kumbha Marg, Pratap Nagar',
    address_en: 'Sector 28, Kumbha Marg, Pratap Nagar, Sanganer, Jaipur',
    address_hi: 'सेक्टर 28, कुंभा मार्ग, प्रताप नगर, सांगानेर, जयपुर',
    phone: '01417122222',
    emergency_phone: '09414088635',
    website: 'https://www.narayanahealth.org/hospitals/jaipur',
    is_24_7: true,
    is_government: false,
    component_facility: true,
    apheresis_facility: true,
    available_blood_groups: allBloodGroups,
    latitude: 26.8035,
    longitude: 75.8168,
  },
  {
    record_key: 'bb-manipal-jaipur',
    name_en: 'Manipal Hospital Blood Bank, Jaipur',
    name_hi: 'मणिपाल अस्पताल ब्लड बैंक, जयपुर',
    pincode: '302039',
    landmark: 'Main Sikar Road, Vidyadhar Nagar',
    address_en: 'Sector 5, Main Sikar Road, Vidyadhar Nagar, Jaipur',
    address_hi: 'सेक्टर 5, मुख्य सीकर रोड, विद्याधर नगर, जयपुर',
    phone: '01415164000',
    emergency_phone: '09001333444',
    website: 'https://www.manipalhospitals.com',
    is_24_7: true,
    is_government: false,
    component_facility: true,
    apheresis_facility: true,
    available_blood_groups: allBloodGroups,
    latitude: 26.9685,
    longitude: 75.7745,
  },
] as const;

export const jaipurDoctors = [
  {
    record_key: 'doc-amit-singhal-fortis',
    hospital_key: 'hosp-fortis-jaipur',
    department_key: 'dept-cardiology',
    role: 'Director, Interventional Cardiology',
    name_en: 'Dr. Amit Kumar Singhal',
    name_hi: 'डॉ. अमित कुमार सिंघल',
    qualifications: ['MBBS', 'MD (Medicine)', 'DM (Cardiology)'],
    languages: ['English', 'Hindi'],
    summary_en:
      'Director, Interventional Cardiology at Fortis Escorts Hospital, Jaipur. Specializes in coronary angioplasty, complex stenting, and heart failure management.',
    summary_hi:
      'फोर्टिस एस्कॉर्ट्स अस्पताल, जयपुर में इंटरवेंशनल कार्डियोलॉजी के निदेशक। कोरोनरी एंजियोप्लास्टी, स्टेंटिंग और हृदय रोग उपचार के विशेषज्ञ।',
    website: 'https://www.fortishealthcare.com/hospitals/jaipur',
  },
  {
    record_key: 'doc-anoop-jhurani-fortis',
    hospital_key: 'hosp-fortis-jaipur',
    department_key: 'dept-orthopedics',
    role: 'Senior Director & HOD, Orthopaedics',
    name_en: 'Dr. Anoop Jhurani',
    name_hi: 'डॉ. अनूप झुरानी',
    qualifications: ['MBBS', 'MS (Orthopedics)'],
    languages: ['English', 'Hindi'],
    summary_en:
      'Senior Director & HOD, Orthopaedics and Joint Replacement at Fortis Escorts Hospital, Jaipur. Focuses on robotic and computer-navigated knee & hip replacement.',
    summary_hi:
      'फोर्टिस एस्कॉर्ट्स अस्पताल, जयपुर में ऑर्थोपेडिक्स एवं जॉइंट रिप्लेसमेंट के विभागाध्यक्ष। रोबोटिक घुटना और कूल्हा प्रत्यारोपण के विशेषज्ञ।',
    website: 'https://www.fortishealthcare.com/hospitals/jaipur',
  },
  {
    record_key: 'doc-neetu-ramrakhiani-fortis',
    hospital_key: 'hosp-fortis-jaipur',
    department_key: 'dept-neurology',
    role: 'Director, Neurology',
    name_en: 'Dr. Neetu Ramrakhiani',
    name_hi: 'डॉ. नीतू रामरखियानी',
    qualifications: ['MBBS', 'MD (Medicine)', 'DM (Neurology)'],
    languages: ['English', 'Hindi'],
    summary_en:
      'Director, Neurology at Fortis Escorts Hospital, Jaipur. Treats stroke, epilepsy, movement disorders, migraine, and neuropathies.',
    summary_hi:
      'फोर्टिस एस्कॉर्ट्स अस्पताल, जयपुर में न्यूरोलॉजी की निदेशक। स्ट्रोक, मिर्गी, माइग्रेन और तंत्रिका विकारों की विशेषज्ञ।',
    website: 'https://www.fortishealthcare.com/hospitals/jaipur',
  },
  {
    record_key: 'doc-sanjeev-sharma-ehcc',
    hospital_key: 'hosp-ehcc-jaipur',
    department_key: 'dept-cardiology',
    role: 'Chairman & Senior Interventional Cardiologist',
    name_en: 'Dr. Sanjeev Sharma',
    name_hi: 'डॉ. संजीव शर्मा',
    qualifications: ['MBBS', 'MD', 'DM (Cardiology)'],
    languages: ['English', 'Hindi'],
    summary_en:
      'Chairman & Senior Interventional Cardiologist at Eternal Hospital (EHCC), Jaipur. Specializes in complex coronary interventions and preventive cardiology.',
    summary_hi:
      'इटरनल अस्पताल (ईएचसीसी), जयपुर में चेयरमैन एवं वरिष्ठ इंटरवेंशनल कार्डियोलॉजिस्ट। जटिल हृदय प्रक्रियाओं के विशेषज्ञ।',
    website: 'https://www.eternalhospital.com',
  },
  {
    record_key: 'doc-surendra-khosya-ehcc',
    hospital_key: 'hosp-ehcc-jaipur',
    department_key: 'dept-neurology',
    role: 'Consultant, Neurology',
    name_en: 'Dr. Surendra Khosya',
    name_hi: 'डॉ. सुरेंद्र खोस्या',
    qualifications: ['MBBS', 'MD', 'DM (Neurology)'],
    languages: ['English', 'Hindi'],
    summary_en:
      'Consultant Neurology (Epilepsy & Stroke Specialist) at Eternal Hospital (EHCC), Jaipur. Manages acute stroke, seizure disorders, and headache syndromes.',
    summary_hi: 'इटरनल अस्पताल (ईएचसीसी), जयपुर में न्यूरोलॉजी (मिर्गी एवं स्ट्रोक) विशेषज्ञ।',
    website: 'https://www.eternalhospital.com',
  },
  {
    record_key: 'doc-rajeev-bhargava-ehcc',
    hospital_key: 'hosp-ehcc-jaipur',
    department_key: 'dept-orthopedics',
    role: 'Chairman & HOD, Orthopaedics',
    name_en: 'Dr. Rajeev Bhargava',
    name_hi: 'डॉ. राजीव भार्गव',
    qualifications: ['MBBS', 'MS (Orthopedics)'],
    languages: ['English', 'Hindi'],
    summary_en:
      'Chairman & HOD, Orthopaedics at Eternal Hospital (EHCC), Jaipur. Specializes in trauma, joint replacement, and reconstructive orthopedics.',
    summary_hi:
      'इटरनल अस्पताल (ईएचसीसी), जयपुर में ऑर्थोपेडिक्स विभाग के चेयरमैन एवं विभागाध्यक्ष। ट्रॉमा और जॉइंट रिप्लेसमेंट विशेषज्ञ।',
    website: 'https://www.eternalhospital.com',
  },
  {
    record_key: 'doc-devendra-shrimal-narayana',
    hospital_key: 'hosp-narayana-jaipur',
    department_key: 'dept-cardiology',
    role: 'Director, Adult Cardiology',
    name_en: 'Dr. Devendra Kumar Shrimal',
    name_hi: 'डॉ. देवेंद्र कुमार श्रीमाल',
    qualifications: ['MBBS', 'MD', 'DM (Cardiology)'],
    languages: ['English', 'Hindi'],
    summary_en:
      'Director, Adult Cardiology at Narayana Multispeciality Hospital, Jaipur. Focuses on interventional cardiology, angiography, and heart failure.',
    summary_hi:
      'नारायणा मल्टीस्पेशलिटी अस्पताल, जयपुर में एडल्ट कार्डियोलॉजी के निदेशक। एंजियोग्राफी और हार्ट फेल्योर उपचार के विशेषज्ञ।',
    website: 'https://www.narayanahealth.org/hospitals/jaipur',
  },
  {
    record_key: 'doc-usha-agarwal-narayana',
    hospital_key: 'hosp-narayana-jaipur',
    department_key: 'dept-gynecology',
    role: 'Senior Consultant, Obstetrics & Gynaecology',
    name_en: 'Dr. Usha Agarwal',
    name_hi: 'डॉ. उषा अग्रवाल',
    qualifications: ['MBBS', 'MS (Obstetrics & Gynaecology)'],
    languages: ['English', 'Hindi'],
    summary_en:
      'Senior Consultant, Obstetrics & Gynaecology at Narayana Multispeciality Hospital, Jaipur. Manages high-risk pregnancies, menstrual disorders, and menopausal care.',
    summary_hi:
      'नारायणा मल्टीस्पेशलिटी अस्पताल, जयपुर में प्रसूति एवं स्त्री रोग की वरिष्ठ विशेषज्ञ। उच्च जोखिम वाली गर्भावस्था और महिला स्वास्थ्य की विशेषज्ञ।',
    website: 'https://www.narayanahealth.org/hospitals/jaipur',
  },
  {
    record_key: 'doc-prashant-mahawar-narayana',
    hospital_key: 'hosp-narayana-jaipur',
    department_key: 'dept-pediatrics',
    role: 'Senior Consultant, Paediatric Cardiology',
    name_en: 'Dr. Prashant Mahawar',
    name_hi: 'डॉ. प्रशांत महावर',
    qualifications: ['MBBS', 'MD (Pediatrics)', 'FNB (Paediatric Cardiology)'],
    languages: ['English', 'Hindi'],
    summary_en:
      'Senior Consultant, Paediatric Cardiology & Pediatrics at Narayana Multispeciality Hospital, Jaipur. Specializes in congenital heart care and fetal echocardiography.',
    summary_hi: 'नारायणा मल्टीस्पेशलिटी अस्पताल, जयपुर में बाल हृदय रोग एवं शिशु रोग विशेषज्ञ।',
    website: 'https://www.narayanahealth.org/hospitals/jaipur',
  },
  {
    record_key: 'doc-sanjeeb-roy-ckbirla',
    hospital_key: 'hosp-ck-birla-jaipur',
    department_key: 'dept-cardiology',
    name_en: 'Dr. Sanjeeb Roy',
    name_hi: 'डॉ. संजीब रॉय',
    qualifications: ['MBBS', 'MD', 'DM (Cardiology)'],
    languages: ['English', 'Hindi'],
    summary_en: 'Director of Cardiology at CK Birla Hospital (Rukmani Birla Hospital), Jaipur.',
    summary_hi: 'सीके बिड़ला अस्पताल (रुक्मणि बिड़ला), जयपुर में कार्डियोलॉजी के निदेशक।',
    website: 'https://ckbirlahospitals.com',
  },
  {
    record_key: 'doc-rahul-sharma-ckbirla',
    hospital_key: 'hosp-ck-birla-jaipur',
    department_key: 'dept-cardiology',
    name_en: 'Dr. Rahul Sharma',
    name_hi: 'डॉ. राहुल शर्मा',
    qualifications: ['MBBS', 'MD', 'DM (Cardiology)'],
    languages: ['English', 'Hindi'],
    summary_en: 'Additional Director & Interventional Cardiologist at CK Birla Hospital, Jaipur.',
    summary_hi: 'सीके बिड़ला अस्पताल, जयपुर में इंटरवेंशनल कार्डियोलॉजिस्ट।',
    website: 'https://ckbirlahospitals.com',
  },
  {
    record_key: 'doc-cp-dadhich-ckbirla',
    hospital_key: 'hosp-ck-birla-jaipur',
    department_key: 'dept-gynecology',
    name_en: 'Dr. C. P. Dadhich',
    name_hi: 'डॉ. सी. पी. दाधीच',
    qualifications: ['MBBS', 'MS (Obstetrics & Gynaecology)'],
    languages: ['English', 'Hindi'],
    summary_en: 'Director, Obstetrics & Gynaecology at CK Birla Hospital, Jaipur.',
    summary_hi: 'सीके बिड़ला अस्पताल, जयपुर में प्रसूति एवं स्त्री रोग के निदेशक।',
    website: 'https://ckbirlahospitals.com',
  },
  {
    record_key: 'doc-namrata-gupta-ckbirla',
    hospital_key: 'hosp-ck-birla-jaipur',
    department_key: 'dept-gynecology',
    name_en: 'Dr. Namrata Gupta',
    name_hi: 'डॉ. नम्रता गुप्ता',
    qualifications: ['MBBS', 'MS (Obstetrics & Gynaecology)'],
    languages: ['English', 'Hindi'],
    summary_en: 'Senior Gynaecologist & Obstetrician at CK Birla Hospital, Jaipur.',
    summary_hi: 'सीके बिड़ला अस्पताल, जयपुर में वरिष्ठ स्त्री एवं प्रसूति रोग विशेषज्ञ।',
    website: 'https://ckbirlahospitals.com',
  },
  {
    record_key: 'doc-amit-gupta-manipal',
    hospital_key: 'hosp-manipal-jaipur',
    department_key: 'dept-cardiology',
    name_en: 'Dr. Amit Gupta',
    name_hi: 'डॉ. अमित गुप्ता',
    qualifications: ['MBBS', 'MD', 'DM (Cardiology)'],
    languages: ['English', 'Hindi'],
    summary_en: 'Senior Cardiologist at Manipal Hospital, Vidyadhar Nagar, Jaipur.',
    summary_hi: 'मणिपाल अस्पताल, विद्याधर नगर, जयपुर में वरिष्ठ हृदय रोग विशेषज्ञ।',
    website: 'https://www.manipalhospitals.com',
  },
  {
    record_key: 'doc-lalitaditya-malik-manipal',
    hospital_key: 'hosp-manipal-jaipur',
    department_key: 'dept-cardiology',
    name_en: 'Dr. Lalitaditya Malik',
    name_hi: 'डॉ. ललितादित्य मलिक',
    qualifications: ['MBBS', 'MS', 'MCh (CTVS)'],
    languages: ['English', 'Hindi'],
    summary_en: 'Cardiothoracic & Vascular Surgeon at Manipal Hospital, Jaipur.',
    summary_hi: 'मणिपाल अस्पताल, जयपुर में कार्डियोथोरेसिक एवं वैस्कुलर सर्जन।',
    website: 'https://www.manipalhospitals.com',
  },
  {
    record_key: 'doc-br-bagaria-manipal',
    hospital_key: 'hosp-manipal-jaipur',
    department_key: 'dept-orthopedics',
    name_en: 'Dr. B. R. Bagaria',
    name_hi: 'डॉ. बी. आर. बगड़िया',
    qualifications: ['MBBS', 'MS (Orthopedics)'],
    languages: ['English', 'Hindi'],
    summary_en:
      'Consultant Orthopaedics (Joint Replacement & Arthroscopy) at Manipal Hospital, Jaipur.',
    summary_hi: 'मणिपाल अस्पताल, जयपुर में हड्डी एवं जोड़ रोग विशेषज्ञ।',
    website: 'https://www.manipalhospitals.com',
  },
  {
    record_key: 'doc-harish-talreja-manipal',
    hospital_key: 'hosp-manipal-jaipur',
    department_key: 'dept-orthopedics',
    name_en: 'Dr. Harish Talreja',
    name_hi: 'डॉ. हरीश तलरेजा',
    qualifications: ['MBBS', 'MS (Orthopedics)'],
    languages: ['English', 'Hindi'],
    summary_en: 'Consultant Orthopaedics at Manipal Hospital, Jaipur.',
    summary_hi: 'मणिपाल अस्पताल, जयपुर में हड्डी एवं जोड़ रोग विशेषज्ञ।',
    website: 'https://www.manipalhospitals.com',
  },
  {
    record_key: 'doc-subhash-kala-sdmh',
    hospital_key: 'hosp-sdmh-jaipur',
    department_key: 'dept-cardiology',
    name_en: 'Dr. Subhash C. Kala',
    name_hi: 'डॉ. सुभाष सी. काला',
    qualifications: ['MBBS', 'MD', 'DM (Cardiology)'],
    languages: ['English', 'Hindi'],
    summary_en:
      'Senior Interventional Cardiologist at Santokba Durlabhji Memorial Hospital (SDMH), Jaipur.',
    summary_hi:
      'संतोकबा दुर्लभजी मेमोरियल अस्पताल (एसडीएमएच), जयपुर में वरिष्ठ इंटरवेंशनल कार्डियोलॉजिस्ट।',
    website: 'https://sdmh.in',
  },
  {
    record_key: 'doc-nitin-kansal-sdmh',
    hospital_key: 'hosp-sdmh-jaipur',
    department_key: 'dept-cardiology',
    name_en: 'Dr. Nitin Kansal',
    name_hi: 'डॉ. नितिन कंसल',
    qualifications: ['MBBS', 'MD', 'DM (Cardiology)'],
    languages: ['English', 'Hindi'],
    summary_en:
      'Cardiologist & Electrophysiology Specialist at Santokba Durlabhji Memorial Hospital (SDMH), Jaipur.',
    summary_hi: 'संतोकबा दुर्लभजी मेमोरियल अस्पताल (एसडीएमएच), जयपुर में हृदय रोग विशेषज्ञ।',
    website: 'https://sdmh.in',
  },
  {
    record_key: 'doc-priya-agarwal-sdmh',
    hospital_key: 'hosp-sdmh-jaipur',
    department_key: 'dept-neurology',
    name_en: 'Dr. Priya Agarwal',
    name_hi: 'डॉ. प्रिया अग्रवाल',
    qualifications: ['MBBS', 'MD', 'DM (Neurology)'],
    languages: ['English', 'Hindi'],
    summary_en:
      'Head of Neurology at Santokba Durlabhji Institute of Neurosciences (SDMH), Jaipur.',
    summary_hi: 'संतोकबा दुर्लभजी मेमोरियल अस्पताल (एसडीएमएच), जयपुर में न्यूरोलॉजी विभागाध्यक्ष।',
    website: 'https://sdmh.in',
  },
  {
    record_key: 'doc-anoop-varma-sdmh',
    hospital_key: 'hosp-sdmh-jaipur',
    department_key: 'dept-neurology',
    name_en: 'Dr. Anoop Ranjan Varma',
    name_hi: 'डॉ. अनूप रंजन वर्मा',
    qualifications: ['MBBS', 'MD', 'DM (Neurology)'],
    languages: ['English', 'Hindi'],
    summary_en: 'Consultant Neurologist at Santokba Durlabhji Memorial Hospital (SDMH), Jaipur.',
    summary_hi: 'संतोकबा दुर्लभजी मेमोरियल अस्पताल (एसडीएमएच), जयपुर में न्यूरोलॉजिस्ट।',
    website: 'https://sdmh.in',
  },
  {
    record_key: 'doc-jp-dhamija-mgmch',
    hospital_key: 'hosp-mgmch-sitapura',
    department_key: 'dept-cardiology',
    name_en: 'Dr. J. P. Dhamija',
    name_hi: 'डॉ. जे. पी. धमीजा',
    qualifications: ['MBBS', 'MD', 'DM (Cardiology)'],
    languages: ['English', 'Hindi'],
    summary_en: 'Senior Interventional Cardiologist at Mahatma Gandhi Hospital, Sitapura, Jaipur.',
    summary_hi: 'महात्मा गांधी अस्पताल, सीतापुरा, जयपुर में वरिष्ठ इंटरवेंशनल कार्डियोलॉजिस्ट।',
    website: 'https://www.mgmch.org',
  },
  {
    record_key: 'doc-devendra-lakhotia-mgmch',
    hospital_key: 'hosp-mgmch-sitapura',
    department_key: 'dept-orthopedics',
    name_en: 'Dr. Devendra Lakhotia',
    name_hi: 'डॉ. देवेंद्र लखोटिया',
    qualifications: ['MBBS', 'MS (Orthopedics)'],
    languages: ['English', 'Hindi'],
    summary_en: 'HOD & Professor of Orthopaedics at Mahatma Gandhi Hospital, Sitapura, Jaipur.',
    summary_hi: 'महात्मा गांधी अस्पताल, सीतापुरा, जयपुर में ऑर्थोपेडिक्स विभाग के विभागाध्यक्ष।',
    website: 'https://www.mgmch.org',
  },
  {
    record_key: 'doc-mohit-kumar-mgmch',
    hospital_key: 'hosp-mgmch-sitapura',
    department_key: 'dept-orthopedics',
    name_en: 'Dr. Mohit Kumar',
    name_hi: 'डॉ. मोहित कुमार',
    qualifications: ['MBBS', 'MS (Orthopedics)'],
    languages: ['English', 'Hindi'],
    summary_en: 'Orthopaedic Surgeon at Mahatma Gandhi Hospital, Sitapura, Jaipur.',
    summary_hi: 'महात्मा गांधी अस्पताल, सीतापुरा, जयपुर में हड्डी एवं जोड़ रोग विशेषज्ञ।',
    website: 'https://www.mgmch.org',
  },
] as const;

// Applies researched values over a seed record. Corrections only replace fields the record
// already has, and researched nulls never erase existing data.
function withDetails<T extends object, D extends { corrections?: Record<string, unknown> }>(
  record: T,
  detail: D | undefined,
) {
  const { corrections = {}, ...facts } = detail ?? ({} as D);
  const fixes = Object.entries(corrections).filter(([key]) => key in record);
  const known = Object.entries(facts).filter(([, value]) => value != null);
  return { ...record, ...Object.fromEntries([...fixes, ...known]) } as T &
    Partial<Omit<D, 'corrections'>>;
}

export async function seedJaipur<
  TQuery extends PgQueryResultHKT,
  TSchema extends Record<string, unknown>,
>(db: PgDatabase<TQuery, TSchema>, options: { reset?: boolean } = {}) {
  const now = new Date();
  const facilityDetails = loadDetails<{
    hospitals: Record<string, FacilityDetail>;
    bloodBanks: Record<string, FacilityDetail>;
  }>('jaipur/facility-research.json');
  const doctorDetails = loadDetails<Record<string, DoctorDetail>>('jaipur/doctor-research.json');
  const hospitalRecords = jaipurHospitals.map((h) =>
    withDetails(h, facilityDetails.hospitals[h.record_key]),
  );
  const bankRecords = jaipurBloodBanks.map((b) =>
    withDetails(b, facilityDetails.bloodBanks[b.record_key]),
  );
  const doctorRecords = jaipurDoctors.map((d) => withDetails(d, doctorDetails[d.record_key]));
  const deptImages = new Map<string, { data: Buffer; rev: string; url: string }>();
  for (const dept of jaipurDepartments) {
    const id = seedUuid(dept.record_key);
    const rev = seedUuid(`img:${dept.record_key}`);
    const data = await renderDepartmentIconImage(dept.icon, dept.name_en);
    deptImages.set(dept.record_key, {
      data,
      rev,
      url: `/api/v1/public/departments/${id}/image?v=${rev}`,
    });
  }
  const hospitalImages = new Map<string, { data: Buffer; rev: string; url: string }>();
  for (const hosp of hospitalRecords) {
    const id = seedUuid(hosp.record_key);
    const rev = seedUuid(`img:${hosp.record_key}`);
    const data = await recordImage(hosp.record_key, () =>
      renderCardImage('hospital', hosp.name_en, hosp.hospital_type),
    );
    hospitalImages.set(hosp.record_key, {
      data,
      rev,
      url: `/api/v1/public/hospitals/${id}/image?v=${rev}`,
    });
  }
  const doctorImages = new Map<string, { data: Buffer; rev: string; url: string }>();
  for (const doc of doctorRecords) {
    const id = seedUuid(doc.record_key);
    const rev = seedUuid(`img:${doc.record_key}`);
    const deptName =
      jaipurDepartments.find((d) => d.record_key === doc.department_key)?.name_en ?? 'Specialist';
    const data = await renderCardImage('doctor', doc.name_en, deptName);
    doctorImages.set(doc.record_key, {
      data,
      rev,
      url: `/api/v1/public/doctors/${id}/image?v=${rev}`,
    });
  }
  const bankImages = new Map<string, { data: Buffer; rev: string; url: string }>();
  for (const bb of bankRecords) {
    const id = seedUuid(bb.record_key);
    const rev = seedUuid(`img:${bb.record_key}`);
    const data = await recordImage(bb.record_key, () =>
      renderCardImage('blood_bank', bb.name_en, bb.is_24_7 ? 'Open 24/7' : `Jaipur ${bb.pincode}`),
    );
    bankImages.set(bb.record_key, {
      data,
      rev,
      url: `/api/v1/public/blood-banks/${id}/image?v=${rev}`,
    });
  }

  const summary = await db.transaction(async (tx) => {
    if (options.reset) {
      await tx.delete(careProviderAffiliations);
      await tx.delete(doctorHospitalAffiliations);
      await tx.delete(doctorDepartments);
      await tx.delete(doctors);
      await tx.delete(medicalDiseases);
      await tx.delete(medicalDepartments);
      await tx.delete(hospitals);
      await tx.delete(careDirectoryEntries);
      await tx.delete(bloodBankDirectoryEntries);
    }

    const deptIds = new Map<string, string>();
    for (const dept of jaipurDepartments) {
      const id = seedUuid(dept.record_key);
      const img = deptImages.get(dept.record_key)!;
      deptIds.set(dept.record_key, id);
      await tx
        .insert(medicalDepartments)
        .values({
          id,
          record_key: dept.record_key,
          name_en: dept.name_en,
          name_hi: dept.name_hi,
          description_en: dept.description_en,
          description_hi: dept.description_hi,
          icon: dept.icon,
          image_url: img.url,
          image_data: img.data,
          image_revision: img.rev,
          sort_order: dept.sort_order,
          is_active: true,
          updated_at: now,
        })
        .onConflictDoUpdate({
          target: medicalDepartments.record_key,
          set: {
            name_en: dept.name_en,
            name_hi: dept.name_hi,
            description_en: dept.description_en,
            description_hi: dept.description_hi,
            icon: dept.icon,
            image_url: img.url,
            image_data: img.data,
            image_revision: img.rev,
            sort_order: dept.sort_order,
            is_active: true,
            updated_at: now,
          },
        });
    }

    for (const disease of jaipurDiseases) {
      const id = seedUuid(disease.record_key);
      const department_id = deptIds.get(disease.department_key)!;
      await tx
        .insert(medicalDiseases)
        .values({
          id,
          record_key: disease.record_key,
          name_en: disease.name_en,
          name_hi: disease.name_hi,
          description_en: disease.description_en,
          description_hi: disease.description_hi,
          symptoms_en: disease.symptoms_en,
          symptoms_hi: disease.symptoms_hi,
          precautions_en: disease.precautions_en,
          precautions_hi: disease.precautions_hi,
          icon: disease.icon,
          department_id,
          is_active: true,
          updated_at: now,
        })
        .onConflictDoUpdate({
          target: medicalDiseases.record_key,
          set: {
            name_en: disease.name_en,
            name_hi: disease.name_hi,
            description_en: disease.description_en,
            description_hi: disease.description_hi,
            symptoms_en: disease.symptoms_en,
            symptoms_hi: disease.symptoms_hi,
            precautions_en: disease.precautions_en,
            precautions_hi: disease.precautions_hi,
            icon: disease.icon,
            department_id,
            is_active: true,
            updated_at: now,
          },
        });
    }

    for (const hosp of hospitalRecords) {
      const id = seedUuid(hosp.record_key);
      const img = hospitalImages.get(hosp.record_key)!;
      const fullAddress = `${hosp.address_line1}, ${hosp.address_line2}, Jaipur, Rajasthan ${hosp.pincode}`;
      await tx
        .insert(careDirectoryEntries)
        .values({
          id,
          recordKey: hosp.record_key,
          kind: 'hospital',
          name: hosp.name_en,
          nameHi: hosp.name_hi,
          city: 'Jaipur',
          address: fullAddress,
          addressHi: hosp.address_hi,
          phone: hosp.phone_1,
          imageUrl: img.url,
          imageAlt: `${hosp.name_en}, Jaipur`,
          details: {
            specialties: [...hosp.specialties],
            qualifications: hosp.nabh_accredited ? 'NABH Accredited' : '',
            registration: '',
            languages: ['English', 'Hindi'],
            providerType: hosp.hospital_type,
            summary: hosp.summary_en,
            precautions: 'Confirm doctor availability and emergency status directly by phone.',
            latitude: hosp.latitude,
            longitude: hosp.longitude,
            imageCredit: hosp.image
              ? `Photo: ${hosp.image.author}, ${hosp.image.license}, via Wikimedia Commons`
              : '',
          },
          published: true,
          reviewedAt: now,
          reviewEvidence: hosp.sources?.join(' ') || hosp.website,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: careDirectoryEntries.recordKey,
          set: {
            name: hosp.name_en,
            nameHi: hosp.name_hi,
            address: fullAddress,
            addressHi: hosp.address_hi,
            phone: hosp.phone_1,
            imageUrl: img.url,
            imageAlt: `${hosp.name_en}, Jaipur`,
            published: true,
            reviewedAt: now,
            reviewEvidence: hosp.sources?.join(' ') || hosp.website,
            updatedAt: now,
          },
        });

      await tx
        .insert(hospitals)
        .values({
          id,
          record_key: hosp.record_key,
          listed: true,
          name_en: hosp.name_en,
          name_hi: hosp.name_hi,
          hospital_type: hosp.hospital_type,
          address_line1: hosp.address_line1,
          address_line2: hosp.address_line2,
          landmark: hosp.landmark,
          address_hi: hosp.address_hi,
          city: 'Jaipur',
          state: 'Rajasthan',
          pincode: hosp.pincode,
          country_code_1: '+91',
          phone_1: hosp.phone_1,
          country_code_2: hosp.phone_2 ? '+91' : '',
          phone_2: hosp.phone_2,
          website: hosp.website,
          email: hosp.email ?? null,
          latitude: hosp.latitude,
          longitude: hosp.longitude,
          accepts_ayushman: hosp.accepts_ayushman,
          accepts_janaadhaar: hosp.accepts_janaadhaar,
          accepts_cghs: hosp.accepts_cghs,
          accepts_esic: hosp.accepts_esic,
          rgahs_approved: hosp.rgahs_approved,
          is_cashless: hosp.is_cashless,
          nabh_accredited: hosp.nabh_accredited,
          is_24_7: hosp.is_24_7,
          cashless_schemes: [...hosp.cashless_schemes],
          specialties: [...hosp.specialties],
          summary_en: hosp.summary_en,
          summary_hi: hosp.summary_hi,
          image_data: img.data,
          image_alt: `${hosp.name_en}, Jaipur`,
          image_revision: img.rev,
          updated_at: now,
        })
        .onConflictDoUpdate({
          target: hospitals.record_key,
          set: {
            listed: true,
            name_en: hosp.name_en,
            name_hi: hosp.name_hi,
            hospital_type: hosp.hospital_type,
            address_line1: hosp.address_line1,
            address_line2: hosp.address_line2,
            landmark: hosp.landmark,
            address_hi: hosp.address_hi,
            pincode: hosp.pincode,
            phone_1: hosp.phone_1,
            phone_2: hosp.phone_2,
            website: hosp.website,
            email: hosp.email ?? null,
            latitude: hosp.latitude,
            longitude: hosp.longitude,
            accepts_ayushman: hosp.accepts_ayushman,
            accepts_janaadhaar: hosp.accepts_janaadhaar,
            accepts_cghs: hosp.accepts_cghs,
            accepts_esic: hosp.accepts_esic,
            rgahs_approved: hosp.rgahs_approved,
            is_cashless: hosp.is_cashless,
            nabh_accredited: hosp.nabh_accredited,
            is_24_7: hosp.is_24_7,
            cashless_schemes: [...hosp.cashless_schemes],
            specialties: [...hosp.specialties],
            summary_en: hosp.summary_en,
            summary_hi: hosp.summary_hi,
            image_data: img.data,
            image_alt: `${hosp.name_en}, Jaipur`,
            image_revision: img.rev,
            updated_at: now,
          },
        });
    }

    for (const doc of doctorRecords) {
      const id = seedUuid(doc.record_key);
      const hosp = hospitalRecords.find((h) => h.record_key === doc.hospital_key)!;
      const hospitalId = seedUuid(hosp.record_key);
      const departmentId = deptIds.get(doc.department_key)!;
      const dept = jaipurDepartments.find((d) => d.record_key === doc.department_key)!;
      const img = doctorImages.get(doc.record_key)!;
      const fullAddress = `${hosp.name_en}, ${hosp.address_line1}, Jaipur, Rajasthan ${hosp.pincode}`;

      await tx
        .insert(careDirectoryEntries)
        .values({
          id,
          recordKey: doc.record_key,
          kind: 'doctor',
          name: doc.name_en,
          nameHi: doc.name_hi,
          city: 'Jaipur',
          address: fullAddress,
          addressHi: `${hosp.name_hi}, ${hosp.address_hi}`,
          phone: hosp.phone_1,
          imageUrl: img.url,
          imageAlt: `${doc.name_en}, ${dept.name_en}`,
          details: {
            specialties: [dept.name_en],
            qualifications: doc.qualifications.join(', '),
            registration: doc.registration_number ?? '',
            languages: [...doc.languages],
            providerType: dept.name_en,
            summary: doc.summary_en,
            precautions: 'Verify OPD consultation hours with the affiliated hospital.',
            latitude: hosp.latitude,
            longitude: hosp.longitude,
          },
          published: true,
          reviewedAt: now,
          reviewEvidence: doc.sources?.join(' ') || doc.website,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: careDirectoryEntries.recordKey,
          set: {
            name: doc.name_en,
            nameHi: doc.name_hi,
            address: fullAddress,
            phone: hosp.phone_1,
            imageUrl: img.url,
            imageAlt: `${doc.name_en}, ${dept.name_en}`,
            published: true,
            reviewedAt: now,
            reviewEvidence: doc.sources?.join(' ') || doc.website,
            updatedAt: now,
          },
        });

      await tx
        .insert(doctors)
        .values({
          id,
          record_key: doc.record_key,
          name_en: doc.name_en,
          name_hi: doc.name_hi,
          address_line1: hosp.name_en,
          address_line2: hosp.address_line1,
          landmark: hosp.landmark,
          address_hi: `${hosp.name_hi}, ${hosp.address_hi}`,
          city: 'Jaipur',
          state: 'Rajasthan',
          pincode: hosp.pincode,
          country_code_1: '+91',
          phone_1: hosp.phone_1,
          website: doc.profile_url ?? doc.website,
          registration_number: doc.registration_number ?? '',
          medical_council: doc.medical_council ?? '',
          experience_years: doc.experience_years ?? null,
          consultation_fee: doc.consultation_fee ?? null,
          email: doc.email ?? null,
          latitude: hosp.latitude,
          longitude: hosp.longitude,
          qualifications: [...doc.qualifications],
          languages: [...doc.languages],
          summary_en: doc.summary_en,
          summary_hi: doc.summary_hi,
          image_data: img.data,
          image_alt: `${doc.name_en}, ${dept.name_en}`,
          image_revision: img.rev,
          updated_at: now,
        })
        .onConflictDoUpdate({
          target: doctors.record_key,
          set: {
            name_en: doc.name_en,
            name_hi: doc.name_hi,
            address_line1: hosp.name_en,
            address_line2: hosp.address_line1,
            landmark: hosp.landmark,
            address_hi: `${hosp.name_hi}, ${hosp.address_hi}`,
            pincode: hosp.pincode,
            phone_1: hosp.phone_1,
            website: doc.profile_url ?? doc.website,
            registration_number: doc.registration_number ?? '',
            medical_council: doc.medical_council ?? '',
            experience_years: doc.experience_years ?? null,
            consultation_fee: doc.consultation_fee ?? null,
            email: doc.email ?? null,
            latitude: hosp.latitude,
            longitude: hosp.longitude,
            qualifications: [...doc.qualifications],
            languages: [...doc.languages],
            summary_en: doc.summary_en,
            summary_hi: doc.summary_hi,
            image_data: img.data,
            image_alt: `${doc.name_en}, ${dept.name_en}`,
            image_revision: img.rev,
            updated_at: now,
          },
        });

      const docRole = 'role' in doc ? doc.role : 'Specialist Consultant';
      await tx
        .insert(doctorDepartments)
        .values({ doctor_id: id, department_id: departmentId })
        .onConflictDoNothing();
      await tx
        .insert(doctorHospitalAffiliations)
        .values({
          doctor_id: id,
          hospital_id: hospitalId,
          role: docRole,
          consultation_mode: 'in_person',
          availability: 'Mon–Sat OPD (Confirm exact slot by phone)',
          days_of_week: [1, 2, 3, 4, 5, 6],
        })
        .onConflictDoUpdate({
          target: [doctorHospitalAffiliations.doctor_id, doctorHospitalAffiliations.hospital_id],
          set: {
            role: docRole,
            consultation_mode: 'in_person',
            availability: 'Mon–Sat OPD (Confirm exact slot by phone)',
            days_of_week: [1, 2, 3, 4, 5, 6],
          },
        });
      await tx
        .insert(careProviderAffiliations)
        .values({ doctorId: id, hospitalId })
        .onConflictDoNothing();
    }

    for (const bb of bankRecords) {
      const id = seedUuid(bb.record_key);
      const img = bankImages.get(bb.record_key)!;
      await tx
        .insert(bloodBankDirectoryEntries)
        .values({
          id,
          record_key: bb.record_key,
          name_en: bb.name_en,
          name_hi: bb.name_hi,
          city: 'Jaipur',
          state: 'Rajasthan',
          pincode: bb.pincode,
          landmark: bb.landmark,
          address_en: bb.address_en,
          address_hi: bb.address_hi,
          country_code: '+91',
          phone: bb.phone,
          emergency_country_code: '+91',
          emergency_phone: bb.emergency_phone,
          website: bb.website,
          email: bb.email ?? null,
          image_url: img.url,
          image_data: img.data,
          image_revision: img.rev,
          is_verified: true,
          verified_at: now,
          is_24_7: bb.is_24_7,
          is_government: bb.is_government,
          component_facility: bb.component_facility,
          apheresis_facility: bb.apheresis_facility,
          available_blood_groups: [...bb.available_blood_groups],
          latitude: bb.latitude,
          longitude: bb.longitude,
          is_active: true,
          updated_at: now,
        })
        .onConflictDoUpdate({
          target: bloodBankDirectoryEntries.record_key,
          set: {
            name_en: bb.name_en,
            name_hi: bb.name_hi,
            pincode: bb.pincode,
            landmark: bb.landmark,
            address_en: bb.address_en,
            address_hi: bb.address_hi,
            phone: bb.phone,
            emergency_phone: bb.emergency_phone,
            website: bb.website,
            email: bb.email ?? null,
            image_url: img.url,
            image_data: img.data,
            image_revision: img.rev,
            is_verified: true,
            verified_at: now,
            is_24_7: bb.is_24_7,
            is_government: bb.is_government,
            component_facility: bb.component_facility,
            apheresis_facility: bb.apheresis_facility,
            available_blood_groups: [...bb.available_blood_groups],
            latitude: bb.latitude,
            longitude: bb.longitude,
            is_active: true,
            updated_at: now,
          },
        });
    }

    const extra = await seedJaipurExtra(tx, now);

    return {
      departments: jaipurDepartments.length,
      diseases: jaipurDiseases.length,
      hospitals: hospitalRecords.length + extra.extraHospitals,
      doctors: doctorRecords.length + extra.extraDoctors,
      bloodBanks: bankRecords.length + extra.extraBloodBanks,
    };
  });

  const wellness = await seedWellness(db, {
    includeSessions: true,
    publish: true,
    refresh: options.reset,
  });
  return { ...summary, wellness };
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const reset = args.has('--reset');
  const mode = args.has('--local') ? '--local' : args.has('--apply') ? '--apply' : null;
  if (!mode) {
    console.log(
      `Validated Jaipur catalog: ${jaipurDepartments.length} departments, ${jaipurDiseases.length} diseases, ${jaipurHospitals.length} hospitals, ${jaipurBloodBanks.length} blood banks. Use --local or --apply (with optional --reset).`,
    );
    return;
  }
  const result = mode === '--local' ? await runLocal(reset) : await runPostgres(reset);
  console.log('Jaipur seed complete:', JSON.stringify(result));
}

async function runPostgres(reset: boolean) {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required with --apply.');
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 1,
    connectionTimeoutMillis: 10_000,
  });
  try {
    return await seedJaipur(drizzle({ client: pool, schema }), { reset });
  } finally {
    await pool.end();
  }
}

async function runLocal(reset: boolean) {
  const { PGlite } = await import('@electric-sql/pglite');
  const { drizzle: drizzleLocal } = await import('drizzle-orm/pglite');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { migrateLocal } = require('../../../scripts/database/migrate-local.cjs') as {
    migrateLocal: (db: InstanceType<typeof PGlite>, folder: string) => Promise<void>;
  };
  const database = new PGlite(resolve('.local/database'));
  try {
    await migrateLocal(database, resolve('database/migrations'));
    return await seedJaipur(drizzleLocal(database, { schema }), { reset });
  } finally {
    await database.close();
  }
}

if (require.main === module)
  void main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Jaipur seed failed.');
    process.exitCode = 1;
  });
