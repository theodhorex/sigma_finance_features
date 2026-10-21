import { redirect } from "next/navigation";
import { buildRedirectUrl } from "@/app/aset/tabs";

export const instant = false;

type SP = Promise<{ [key: string]: string | string[] | undefined }>;

export default async function AsetBersihPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  redirect(buildRedirectUrl("/aset/inventaris", sp));
}
