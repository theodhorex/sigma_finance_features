import Link from "next/link";
import type { RecentUpload } from "@/lib/types/dashboard";
import { Upload } from "./icons";
import { Card } from "./ui/Card";
import { CardHeader } from "./ui/CardHeader";
import { EmptyState } from "./ui/EmptyState";
import RecentUploadsTable from "./RecentUploadsTable";

export default function RecentUploads({ items }: { items: RecentUpload[] }) {
  return (
    <Card aria-labelledby="riwayat">
      <CardHeader
        title="Riwayat Unggah Terakhir"
        titleIdentifier="riwayat"
        action={
          <Link href="/pencatatan" className="btn btn-primary">
            <Upload className="size-4" /> Unggah Baru
          </Link>
        }
      />
      {items.length === 0 ? (
        <EmptyState
          title="Belum ada unggahan"
          description="Belum ada riwayat berkas yang diunggah."
        />
      ) : (
        <RecentUploadsTable items={items} />
      )}
    </Card>
  );
}
