"use client";

import { Moon, Bell, User } from "lucide-react";

interface HeaderProps {
  title: string;
  description?: string;
}

export default function AppHeader({ title, description }: HeaderProps) {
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
      </div>
    </header>
  );
}
