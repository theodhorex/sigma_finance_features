import PilarPage from "@/app/neraca/components/PilarPage";
import { LIABILITAS_RINGKASAN_PATH } from "../tabs";

export const instant = false;

type SP = Promise<{ [key: string]: string | string[] | undefined }>;

export default function LiabilitasRingkasanPage({ searchParams }: { searchParams: SP }) {
  return <PilarPage pilar="liabilitas" searchParams={searchParams} basePath={LIABILITAS_RINGKASAN_PATH} />;
}
