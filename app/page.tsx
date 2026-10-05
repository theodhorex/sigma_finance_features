import {
  LayoutDashboard,
  Factory,
  Box,
  Folder,
  Users,
  Moon,
  Bell,
  ChevronDown,
  Package,
  ArrowUpRight,
  Pencil,
  FileText,
  ListTodo,
  ExternalLink,
  Eye,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import Image from "next/image";

export default function Home() {
  return (
    <div className="flex w-full h-full min-h-screen bg-[#0b1016] text-white font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-[#111823] flex flex-col border-r border-[#1e293b]">
        <div className="p-6">
          <div className="flex flex-col text-2xl font-bold tracking-widest text-white leading-tight">
            SIGMA
            <span className="text-sm font-medium tracking-wide text-gray-400 -mt-1">
              ICHIBOT
            </span>
          </div>
        </div>

        <nav className="flex-1 px-4 space-y-1 mt-2">
          <a
            href="#"
            className="flex items-center justify-between px-4 py-2.5 bg-white text-black rounded-lg group"
          >
            <div className="flex items-center gap-3">
              <LayoutDashboard className="w-5 h-5" />
              <span className="font-medium text-sm">Dashboard</span>
            </div>
          </a>

          {[
            { name: "Production", icon: Factory },
            { name: "Ichicraft", icon: Box },
            { name: "Project", icon: Folder },
            { name: "HRD", icon: Users },
          ].map((item) => (
            <a
              key={item.name}
              href="#"
              className="flex items-center justify-between px-4 py-2.5 text-gray-400 hover:text-white hover:bg-[#1a222f] rounded-lg transition-colors"
            >
              <div className="flex items-center gap-3">
                <item.icon className="w-5 h-5" />
                <span className="font-medium text-sm">{item.name}</span>
              </div>
              <ChevronDown className="w-4 h-4 opacity-50 -rotate-90" />
            </a>
          ))}
        </nav>

        <div className="p-4 border-t border-[#1e293b] text-[10px] text-gray-500 leading-tight">
          SISTEM INFORMASI MANAJERIAL &<br />
          ADMINISTRASI ICHIBOT
          <div className="mt-1">Powered by Ichibot 2026</div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Header */}
        <header className="h-20 flex items-center justify-between px-8 bg-[#111823] border-b border-[#1e293b]">
          <div className="flex items-center gap-4">
            <div className="w-8 h-8 rounded bg-[#1a222f] flex items-center justify-center border border-[#2d3748]">
              <LayoutDashboard className="w-5 h-5 text-gray-300" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-white leading-tight">
                Dashboard
              </h1>
              <p className="text-xs text-gray-400">
                Temukan semua informasi penting pekerjaan anda disini
              </p>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <button className="text-gray-400 hover:text-white transition-colors">
              <Moon className="w-5 h-5" />
            </button>
            <div className="relative cursor-pointer text-gray-400 hover:text-white transition-colors">
              <Bell className="w-5 h-5" />
              <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-rose-500 rounded-full border-2 border-[#111823] text-[8px] font-bold flex items-center justify-center text-white">
                5
              </span>
            </div>
            <div className="flex items-center gap-3 pl-4 border-l border-[#1e293b] cursor-pointer">
              <div className="text-right">
                <div className="text-sm font-medium text-white">Theodore</div>
                <div className="text-[10px] text-gray-400 font-medium">
                  EXTERNAL
                </div>
              </div>
              <Image
                src="https://api.dicebear.com/7.x/avataaars/svg?seed=Theodore"
                alt="Profile"
                width={36}
                height={36}
                className="w-9 h-9 rounded-full bg-indigo-500"
              />
              <ChevronDown className="w-4 h-4 text-gray-400" />
            </div>
          </div>
        </header>

        {/* Content Scrollable */}
        <div className="flex-1 overflow-auto p-8">
          {/* Top Card */}
          <div className="w-72 bg-[#17212e] rounded-xl p-5 border border-[#1e293b] mb-6 relative group cursor-pointer hover:border-[#2d3b50] transition-colors">
            <Package className="w-6 h-6 text-blue-400 mb-4" />
            <h3 className="text-white font-medium text-sm">POS Barang</h3>
            <p className="text-gray-400 text-xs mt-1">Stok & Inventory</p>
            <ArrowUpRight className="w-4 h-4 text-gray-500 absolute top-4 right-4 group-hover:text-white transition-colors" />
          </div>

          {/* Grid Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              {/* Form Card */}
              <div className="bg-[#111823] rounded-xl border border-[#1e293b] flex flex-col overflow-hidden">
                <div className="p-5 border-b border-[#1e293b] flex items-center gap-2">
                  <Pencil className="w-4 h-4 text-blue-400" />
                  <h2 className="text-sm font-medium text-white">
                    Apa yang anda lakukan hari ini?
                  </h2>
                </div>
                
                <div className="p-5 space-y-4">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Kegiatan. cth: Print gambar"
                      className="flex-1 bg-[#0b1016] border border-[#1e293b] rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
                    />
                    <button className="bg-[#1a2636] hover:bg-[#202f43] text-gray-300 px-5 py-2.5 rounded-lg text-sm font-medium transition-colors">
                      Simpan
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Masalah / kendala (opsional)"
                      className="flex-1 bg-[#0b1016] border border-[#1e293b] rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
                    />
                    <button className="bg-[#1a2636] hover:bg-[#202f43] text-gray-300 px-5 py-2.5 rounded-lg text-sm font-medium transition-colors">
                      Simpan
                    </button>
                  </div>
                </div>

                <div className="flex-1 flex flex-col items-center justify-center p-10 text-center text-gray-500 opacity-60 min-h-[250px]">
                  <FileText className="w-8 h-8 mb-3" />
                  <p className="text-sm font-medium mb-1">
                    Belum ada kegiatan hari ini
                  </p>
                  <p className="text-xs">
                    Tambahkan kegiatan & masalah satu per satu
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column */}
            <div className="lg:col-span-7">
              <div className="bg-[#111823] rounded-xl border border-[#1e293b] flex flex-col h-full">
                <div className="p-5 border-b border-[#1e293b] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ListTodo className="w-4 h-4 text-emerald-400" />
                    <h2 className="text-sm font-medium text-white">
                      Daily Report Terakhir
                    </h2>
                  </div>
                  <button className="flex items-center gap-2 text-xs text-gray-400 hover:text-white transition-colors">
                    <ExternalLink className="w-3.5 h-3.5" />
                    Log Activity
                  </button>
                </div>

                <div className="p-0 overflow-y-auto max-h-[600px]">
                  {/* Item 1 */}
                  <div className="p-6 border-b border-[#1e293b]">
                    <div className="flex items-center justify-between mb-5">
                      <div className="flex items-center gap-2 text-sm text-gray-300">
                        <div className="w-4 h-4 rounded bg-[#1a222f] flex items-center justify-center">
                           <FileText className="w-2.5 h-2.5 text-gray-400" />
                        </div>
                        Senin, 21 September 2026
                      </div>
                      <button className="text-gray-500 hover:text-gray-300 transition-colors">
                        <Eye className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Kegiatan */}
                      <div>
                        <div className="flex items-center gap-2 mb-3">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-[11px] font-semibold tracking-wider text-emerald-400">
                            KEGIATAN
                          </span>
                        </div>
                        <ul className="space-y-2.5 text-xs text-gray-300">
                          <li className="flex gap-2">
                            <span className="text-emerald-400 shrink-0 mt-0.5">•</span>
                            <span>Mengubah upload menjadi staging ImportBatch dan ImportRow, tanpa langsung membuat jurnal.</span>
                          </li>
                          <li className="flex gap-2">
                            <span className="text-emerald-400 shrink-0 mt-0.5">•</span>
                            <span>Menambahkan pencocokan rule berdasarkan kategori dokumen dan prioritas keyword terpanjang.</span>
                          </li>
                          <li className="flex gap-2">
                            <span className="text-emerald-400 shrink-0 mt-0.5">•</span>
                            <span>Membuat endpoint /api/generate untuk mengubah antrean menjadi JournalEntry secara FIFO dan idempotent.</span>
                          </li>
                          <li className="flex gap-2">
                            <span className="text-emerald-400 shrink-0 mt-0.5">•</span>
                            <span>Mengoptimalkan laporan agar agregasi database hanya berjalan satu kali per render, serta menambahkan selisih dan ringkasan transaksi.</span>
                          </li>
                          <li className="flex gap-2">
                            <span className="text-emerald-400 shrink-0 mt-0.5">•</span>
                            <span>Membuat tiga kartu upload untuk PEMASUKAN, PENGELUARAN, dan ASET, dengan state upload terisolasi.</span>
                          </li>
                          <li className="flex gap-2">
                            <span className="text-emerald-400 shrink-0 mt-0.5">•</span>
                            <span>Menambahkan tombol Generate Financial Report, status antrean, spinner, banner hasil, dan refresh dashboard tanpa reload penuh.</span>
                          </li>
                          <li className="flex gap-2">
                            <span className="text-emerald-400 shrink-0 mt-0.5">•</span>
                            <span>Rincian laporan per akun</span>
                          </li>
                          <li className="flex gap-2">
                            <span className="text-emerald-400 shrink-0 mt-0.5">•</span>
                            <span>Perbaikan bug review manual</span>
                          </li>
                          <li className="flex gap-2">
                            <span className="text-emerald-400 shrink-0 mt-0.5">•</span>
                            <span>Fitur Reset Data(opsional)</span>
                          </li>
                          <li className="flex gap-2">
                            <span className="text-emerald-400 shrink-0 mt-0.5">•</span>
                            <span>Fitur Saldo Awal / Modal(opsional)</span>
                          </li>
                          <li className="flex gap-2">
                            <span className="text-emerald-400 shrink-0 mt-0.5">•</span>
                            <span>Validasi dan dokumentasi</span>
                          </li>
                        </ul>
                      </div>

                      {/* Masalah */}
                      <div>
                        <div className="flex items-center gap-2 mb-3">
                          <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                          <span className="text-[11px] font-semibold tracking-wider text-rose-500">
                            MASALAH
                          </span>
                        </div>
                        <ul className="space-y-2.5 text-xs text-gray-300">
                          <li className="flex gap-2">
                            <span className="text-rose-500 shrink-0 mt-0.5">•</span>
                            <span>agent limit</span>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Item 2 */}
                  <div className="p-6">
                    <div className="flex items-center justify-between mb-5">
                      <div className="flex items-center gap-2 text-sm text-gray-300">
                        <div className="w-4 h-4 rounded bg-[#1a222f] flex items-center justify-center">
                           <FileText className="w-2.5 h-2.5 text-gray-400" />
                        </div>
                        Jumat, 18 September 2026
                      </div>
                      <button className="text-gray-500 hover:text-gray-300 transition-colors">
                        <Eye className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Kegiatan */}
                      <div>
                        <div className="flex items-center gap-2 mb-3">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-[11px] font-semibold tracking-wider text-emerald-400">
                            KEGIATAN
                          </span>
                        </div>
                        <ul className="space-y-2.5 text-xs text-gray-300">
                          <li className="flex gap-2">
                            <span className="text-emerald-400 shrink-0 mt-0.5">•</span>
                            <span>connect database untuk project financial report</span>
                          </li>
                        </ul>
                      </div>

                      {/* Masalah */}
                      <div>
                        <div className="flex items-center gap-2 mb-3">
                          <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                          <span className="text-[11px] font-semibold tracking-wider text-rose-500">
                            MASALAH
                          </span>
                        </div>
                        <ul className="space-y-2.5 text-xs text-gray-300">
                          <li className="flex gap-2">
                            <span className="text-rose-500 shrink-0 mt-0.5">•</span>
                            <span>claude limit</span>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
