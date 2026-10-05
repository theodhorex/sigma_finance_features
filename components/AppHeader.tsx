"use client";

import { Moon, Bell, ChevronDown } from "lucide-react";
import Image from "next/image";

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
            <div className="text-[10px] text-gray-400 font-medium">EXTERNAL</div>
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
  );
}
