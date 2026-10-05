import Sidebar from "./Sidebar";
import AppHeader from "./AppHeader";

interface AppShellProps {
  children: React.ReactNode;
  title: string;
  description?: string;
}

export default function AppShell({ children, title, description }: AppShellProps) {
  return (
    <div className="flex w-full min-h-screen bg-[#0b1016] text-white font-sans">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 h-screen">
        <AppHeader title={title} description={description} />
        <main className="flex-1 overflow-auto p-8">{children}</main>
      </div>
    </div>
  );
}
