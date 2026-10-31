import { describe, expect, it } from "vitest";
import {
  ATTRIB_A11Y,
  DEFAULT_PREFS,
  NOMOR_PRASETEL,
  PRASETEL,
  applyA11yPrefs,
  parseA11yPrefs,
  prasetelById,
  resolveTema,
  serializeA11yPrefs,
  type Prefs,
} from "@/lib/aksesibilitas";

const MEDIA_NOL = { temaGelap: false, kontrasTinggi: false, gerakKurang: false } as const;
const MEDIA_ALL = { temaGelap: true, kontrasTinggi: true, gerakKurang: true } as const;

describe("Aksesibilitas - bawaan", () => {
  it("punya nilai bawaan yang masuk akal", () => {
    expect(DEFAULT_PREFS).toEqual({
      tema: "otomatis",
      kontras: "normal",
      warna: "standar",
      ukuranTeks: 100,
      huruf: "bawaan",
      jarak: "normal",
      gerak: "normal",
      mode: "normal",
      target: "normal",
    });
  });

  it("setiap preferensi punya nama atribut data-a11y-*", () => {
    expect(Object.values(ATTRIB_A11Y)).toEqual([
      "data-a11y-tema",
      "data-a11y-kontras",
      "data-a11y-warna",
      "data-a11y-teks",
      "data-a11y-huruf",
      "data-a11y-jarak",
      "data-a11y-gerak",
      "data-a11y-mode",
      "data-a11y-target",
    ]);
    expect(Object.keys(ATTRIB_A11Y).length).toBe(Object.keys(DEFAULT_PREFS).length);
  });
});

describe("Aksesibilitas - parseA11yPrefs", () => {
  it("baca JSON utuh dengan semua nilai sah", () => {
    const p = parseA11yPrefs(
      JSON.stringify({
        tema: "gelap",
        kontras: "tinggi",
        warna: "aman",
        ukuranTeks: 150,
        huruf: "mudah",
        jarak: "longgar",
        gerak: "kurang",
        mode: "tenang",
        target: "besar",
      }),
      MEDIA_NOL,
    );
    expect(p).toEqual({
      tema: "gelap",
      kontras: "tinggi",
      warna: "aman",
      ukuranTeks: 150,
      huruf: "mudah",
      jarak: "longgar",
      gerak: "kurang",
      mode: "tenang",
      target: "besar",
    });
  });

  it("nilai tak dikenal jatuh ke bawaan tanpa melempar", () => {
    const p = parseA11yPrefs(
      JSON.stringify({
        tema: "ungu",
        kontras: 5,
        warna: "boring",
        ukuranTeks: 999,
        huruf: "comic-sans",
        jarak: "rapat",
        gerak: "kencang",
        mode: "ramai",
        target: "kecil",
      }),
      MEDIA_NOL,
    );
    expect(p).toEqual(DEFAULT_PREFS);
  });

  it("localStorage rusak (bukan JSON) tidak melempar", () => {
    expect(parseA11yPrefs("{bukan json", MEDIA_NOL)).toEqual(DEFAULT_PREFS);
    expect(parseA11yPrefs(null, MEDIA_NOL)).toEqual(DEFAULT_PREFS);
    expect(parseA11yPrefs(undefined, MEDIA_NOL)).toEqual(DEFAULT_PREFS);
    expect(parseA11yPrefs("[1,2]", MEDIA_NOL)).toEqual(DEFAULT_PREFS);
    expect(parseA11yPrefs("123", MEDIA_NOL)).toEqual(DEFAULT_PREFS);
  });

  it("kunci hilang memakai bawaan dari media query", () => {
    const p = parseA11yPrefs(JSON.stringify({ tema: "terang" }), MEDIA_ALL);
    expect(p.tema).toBe("terang");
    expect(p.kontras).toBe("tinggi");
    expect(p.gerak).toBe("kurang");
    expect(p.ukuranTeks).toBe(100);
  });

  it("yang disimpan menang atas media query", () => {
    const p = parseA11yPrefs(
      JSON.stringify({ kontras: "normal", gerak: "normal" }),
      MEDIA_ALL,
    );
    expect(p.kontras).toBe("normal");
    expect(p.gerak).toBe("normal");
  });

  it("honori kunci theme lama bila a11y kosong", () => {
    expect(parseA11yPrefs(null, MEDIA_NOL, "light").tema).toBe("terang");
    expect(parseA11yPrefs(null, MEDIA_NOL, "dark").tema).toBe("gelap");
    expect(parseA11yPrefs(null, MEDIA_NOL, "aneh").tema).toBe("otomatis");
  });

  it("a11y yang sudah ada menang atas theme lama", () => {
    const p = parseA11yPrefs(JSON.stringify({ tema: "gelap" }), MEDIA_NOL, "light");
    expect(p.tema).toBe("gelap");
  });
});

describe("Aksesibilitas - serializeA11yPrefs", () => {
  it("putar balik: parse(serialize(p)) sama dengan p", () => {
    const p: Prefs = { ...DEFAULT_PREFS, tema: "terang", kontras: "tinggi", ukuranTeks: 125 };
    expect(parseA11yPrefs(serializeA11yPrefs(p), MEDIA_NOL)).toEqual(p);
  });

  it("hanya memuat kunci yang dikenal", () => {
    const p: Prefs = { ...DEFAULT_PREFS, tema: "gelap" };
    const dumped = JSON.parse(serializeA11yPrefs(p));
    expect(Object.keys(dumped).sort()).toEqual(Object.keys(DEFAULT_PREFS).sort());
  });
});

describe("Aksesibilitas - resolveTema", () => {
  it("otomatis ikut sistem", () => {
    expect(resolveTema("otomatis", true)).toBe("gelap");
    expect(resolveTema("otomatis", false)).toBe("terang");
  });
  it("pilihan eksplisit mengatasi sistem", () => {
    expect(resolveTema("terang", true)).toBe("terang");
    expect(resolveTema("gelap", false)).toBe("gelap");
  });
});

describe("Aksesibilitas - prasetel", () => {
  const labelKu = (set: Set<string>) => set;

  it("ada lima prasetel dengan label unik", () => {
    expect(PRASETEL).toHaveLength(5);
    const labels = new Set(PRASETEL.map((x) => x.label));
    expect(labelKu(labels).size).toBe(5);
  });

  it("prasetel Mudah dibaca menyetel huruf disleksia dan jarak longgar", () => {
    const gabung = { ...DEFAULT_PREFS, ...prasetelById("mudah-dibaca")!.prefs };
    expect(gabung.huruf).toBe("disleksia");
    expect(gabung.jarak).toBe("longgar");
  });

  it("prasetel Buta warna menyetel palet aman saja", () => {
    const gabung = { ...DEFAULT_PREFS, ...prasetelById("buta-warna")!.prefs };
    expect(gabung.warna).toBe("aman");
    expect(gabung.kontras).toBe("normal");
    expect(gabung.mode).toBe("normal");
  });

  it("prasetel Penglihatan rendah menyetel kontras tinggi, teks 150%, sasaran besar", () => {
    const gabung = { ...DEFAULT_PREFS, ...prasetelById("penglihatan-rendah")!.prefs };
    expect(gabung.kontras).toBe("tinggi");
    expect(gabung.ukuranTeks).toBe(150);
    expect(gabung.target).toBe("besar");
  });

  it("prasetel Tenang menyetel mode tenang dan kurangi gerak", () => {
    const gabung = { ...DEFAULT_PREFS, ...prasetelById("tenang")!.prefs };
    expect(gabung.mode).toBe("tenang");
    expect(gabung.gerak).toBe("kurang");
  });

  it("prasetel Bawaan mengembalikan seluruh preferensi ke asal", () => {
    expect(prasetelById("bawaan")!.prefs).toEqual(DEFAULT_PREFS);
  });

  it("nomor prasetel 1..5 sesuai urutan tampil di panel", () => {
    expect(NOMOR_PRASETEL.map((nomor) => nomor.id)).toEqual(PRASETEL.map((x) => x.id));
  });
});

describe("Aksesibilitas - applyA11yPrefs", () => {
  function elemenPalsu() {
    const kelas = new Set<string>();
    const atr = new Map<string, string>();
    return {
      classList: {
        contains: (c: string) => kelas.has(c),
        toggle: (c: string, paksa: boolean) => (paksa ? kelas.add(c) : kelas.delete(c)),
      },
      setAttribute: (n: string, v: string) => atr.set(n, v),
      removeAttribute: (n: string) => atr.delete(n),
      kelas,
      atr,
    };
  }

  it("pasang atribut data-a11y-* dan kelas light untuk tema terang", () => {
    const el = elemenPalsu();
    applyA11yPrefs({ ...DEFAULT_PREFS, tema: "terang", kontras: "tinggi" }, el as never, false);
    expect(el.kelas.has("light")).toBe(true);
    expect(el.atr.get("data-a11y-kontras")).toBe("tinggi");
    expect(el.atr.get("data-a11y-teks")).toBe("100");
    expect(el.atr.get("data-a11y-mode")).toBe("normal");
  });

  it("tema gelap tidak memasang kelas light", () => {
    const el = elemenPalsu();
    applyA11yPrefs(DEFAULT_PREFS, el as never, true);
    expect(el.kelas.has("light")).toBe(false);
    expect(el.atr.get("data-a11y-tema")).toBe("otomatis");
  });
});
