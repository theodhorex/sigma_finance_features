// Tombol Simpan dan Batal berbentuk ikon, dipakai sama di semua form dan baris edit. Nama tombol muncul saat disorot.
import Ikon from "@/components/ui/Ikon";

const dasar = "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors disabled:opacity-40";

export function TombolSimpan({ onClick, disabled, judul = "Simpan" }: { onClick: () => void; disabled?: boolean; judul?: string }) {
  return (
    <button type="button" className={`${dasar} bg-brand text-white hover:bg-brand-hover`} title={judul} aria-label={judul} disabled={disabled} onClick={onClick}>
      <Ikon nama="centang" className="h-4 w-4" />
    </button>
  );
}

export function TombolBatal({ onClick, disabled, judul = "Batal" }: { onClick: () => void; disabled?: boolean; judul?: string }) {
  return (
    <button type="button" className={`${dasar} border border-line bg-surface text-ink-soft hover:border-red-400 hover:text-red-600`} title={judul} aria-label={judul} disabled={disabled} onClick={onClick}>
      <Ikon nama="silang" className="h-4 w-4" />
    </button>
  );
}
