// Preferensi aksesibilitas: nilai sah, bawaan, baca/tulis penyimpanan, dan penerapan ke elemen akar.
// Murni (tanpa akses browser); elemen dan media query disuntik supaya mudah diuji.

export const TEMA = ["otomatis", "terang", "gelap"] as const;
export const KONTRAS = ["normal", "tinggi"] as const;
export const WARNA = ["standar", "aman"] as const;
export const UKURAN_TEKS = [100, 125, 150, 175, 200] as const;
export const HURUF = ["bawaan", "mudah", "disleksia"] as const;
export const JARAK = ["normal", "longgar"] as const;
export const GERAK = ["normal", "kurang"] as const;
export const MODE = ["normal", "tenang"] as const;
export const TARGET = ["normal", "besar"] as const;

export interface Prefs {
  tema: (typeof TEMA)[number];
  kontras: (typeof KONTRAS)[number];
  warna: (typeof WARNA)[number];
  ukuranTeks: (typeof UKURAN_TEKS)[number];
  huruf: (typeof HURUF)[number];
  jarak: (typeof JARAK)[number];
  gerak: (typeof GERAK)[number];
  mode: (typeof MODE)[number];
  target: (typeof TARGET)[number];
}

export interface MediaSistem {
  temaGelap: boolean;
  kontrasTinggi: boolean;
  gerakKurang: boolean;
}

export const DEFAULT_PREFS: Prefs = {
  tema: "otomatis",
  kontras: "normal",
  warna: "standar",
  ukuranTeks: 100,
  huruf: "bawaan",
  jarak: "normal",
  gerak: "normal",
  mode: "normal",
  target: "normal",
};

export const ATTRIB_A11Y: Record<keyof Prefs, string> = {
  tema: "data-a11y-tema",
  kontras: "data-a11y-kontras",
  warna: "data-a11y-warna",
  ukuranTeks: "data-a11y-teks",
  huruf: "data-a11y-huruf",
  jarak: "data-a11y-jarak",
  gerak: "data-a11y-gerak",
  mode: "data-a11y-mode",
  target: "data-a11y-target",
};

const NILAI_SAH: { [K in keyof Prefs]: readonly Prefs[K][] } = {
  tema: TEMA,
  kontras: KONTRAS,
  warna: WARNA,
  ukuranTeks: UKURAN_TEKS,
  huruf: HURUF,
  jarak: JARAK,
  gerak: GERAK,
  mode: MODE,
  target: TARGET,
};

const KUNCI = Object.keys(DEFAULT_PREFS) as (keyof Prefs)[];

function ambil<K extends keyof Prefs>(sumber: Record<string, unknown>, kunci: K): Prefs[K] | undefined {
  const nilai = sumber[kunci];
  return (NILAI_SAH[kunci] as readonly unknown[]).includes(nilai) ? (nilai as Prefs[K]) : undefined;
}

/**
 * Baca preferensi dari teks penyimpanan. Tidak pernah melempar: teks rusak atau nilai tak dikenal jatuh ke bawaan.
 * Bawaan kontras dan gerak mengikuti media query sistem; kunci tema lama ("light"/"dark") dihormati bila tema belum tersimpan.
 */
export function parseA11yPrefs(raw: string | null | undefined, media: MediaSistem, temaLama?: string | null): Prefs {
  let sumber: Record<string, unknown> = {};
  if (raw) {
    try {
      const hasil: unknown = JSON.parse(raw);
      if (hasil && typeof hasil === "object" && !Array.isArray(hasil)) sumber = hasil as Record<string, unknown>;
    } catch {
      // penyimpanan rusak: pakai bawaan
    }
  }
  const bawaan: Prefs = {
    ...DEFAULT_PREFS,
    kontras: media.kontrasTinggi ? "tinggi" : "normal",
    gerak: media.gerakKurang ? "kurang" : "normal",
  };
  const hasil: Prefs = { ...bawaan };
  for (const k of KUNCI) {
    const nilai = ambil(sumber, k);
    if (nilai !== undefined) (hasil as unknown as Record<string, unknown>)[k] = nilai;
  }
  if (ambil(sumber, "tema") === undefined) {
    if (temaLama === "light") hasil.tema = "terang";
    else if (temaLama === "dark") hasil.tema = "gelap";
  }
  return hasil;
}

export function serializeA11yPrefs(prefs: Prefs): string {
  const keluar: Record<string, unknown> = {};
  for (const k of KUNCI) keluar[k] = prefs[k];
  return JSON.stringify(keluar);
}

/** Tema yang benar-benar tampil: "otomatis" mengikuti sistem. */
export function resolveTema(tema: Prefs["tema"], sistemGelap: boolean): "terang" | "gelap" {
  if (tema === "otomatis") return sistemGelap ? "gelap" : "terang";
  return tema;
}

export interface ElemenAkar {
  classList: { toggle(kelas: string, paksa: boolean): unknown };
  setAttribute(nama: string, nilai: string): unknown;
}

/** Pasang atribut `data-a11y-*` dan kelas `light` pada elemen akar. */
export function applyA11yPrefs(prefs: Prefs, el: ElemenAkar, sistemGelap: boolean): void {
  for (const k of KUNCI) el.setAttribute(ATTRIB_A11Y[k], String(prefs[k]));
  el.classList.toggle("light", resolveTema(prefs.tema, sistemGelap) === "terang");
}

export interface Prasetel {
  id: string;
  label: string;
  prefs: Partial<Prefs>;
}

export const PRASETEL: readonly Prasetel[] = [
  { id: "bawaan", label: "Bawaan", prefs: { ...DEFAULT_PREFS } },
  { id: "mudah-dibaca", label: "Mudah dibaca", prefs: { huruf: "disleksia", jarak: "longgar" } },
  { id: "buta-warna", label: "Buta warna", prefs: { warna: "aman" } },
  { id: "penglihatan-rendah", label: "Penglihatan rendah", prefs: { kontras: "tinggi", ukuranTeks: 150, target: "besar" } },
  { id: "tenang", label: "Tenang", prefs: { mode: "tenang", gerak: "kurang" } },
];

/** Nomor 1..5 sesuai urutan tampil di panel. */
export const NOMOR_PRASETEL = PRASETEL.map((p, i) => ({ id: p.id, nomor: i + 1 }));

export function prasetelById(id: string): Prasetel | undefined {
  return PRASETEL.find((p) => p.id === id);
}
