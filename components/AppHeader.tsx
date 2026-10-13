"use client";

import { useState } from "react";
import { Moon, Bell, LogOut, Loader2, User } from "lucide-react";
import { useRouter } from "next/navigation";

interface HeaderProps {
  title: string;
  description?: string;
}

export default function AppHeader({ title, description }: HeaderProps) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      window.location.href = "/login";
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="h-20 flex items-center justify-between px-8 bg-[#111823] border-b border-[#1e293b] shrink-0">
      <div>
        <h1 className="text-lg font-semibold text-white leading-tight">{title}</h1>
        {description && (
          <p className="text-xs text-gray-400 mt-0.5">{description}</p>
        )}
      </div>

      <div className="flex items-center gap-4 sm:gap-6">
        <button
          className="text-gray-400 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-[#1a222f]"
          title="Tampilan Mode"
        >
          <Moon className="w-5 h-5" />
        </button>

        <div
          className="relative cursor-pointer text-gray-400 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-[#1a222f]"
          title="Notifikasi"
        >
          <Bell className="w-5 h-5" />
        </div>

        <div className="flex items-center gap-3 pl-4 border-l border-[#1e293b]">
          <div className="w-8 h-8 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
            <User className="w-4 h-4" />
          </div>
          <div className="text-left hidden sm:block">
            <div className="text-xs font-semibold text-white">Admin Ichibot</div>
            <div className="text-[10px] text-gray-400 font-medium">INTERNAL</div>
          </div>
        </div>

        <button
          onClick={handleLogout}
          disabled={loggingOut}
          title="Keluar dari sistem"
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1a222f] hover:bg-rose-500/10 border border-[#1e293b] hover:border-rose-500/30 text-gray-400 hover:text-rose-400 text-xs font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-50"
        >
          {loggingOut ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <LogOut className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
