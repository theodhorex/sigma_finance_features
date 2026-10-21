import PilarPage from "@/app/neraca/components/PilarPage";

export const instant = false;

type SP = Promise<{ [key: string]: string | string[] | undefined }>;

export default function AsetPage({ searchParams }: { searchParams: SP }) {
  return <PilarPage pilar="aset" searchParams={searchParams} basePath="/aset" />;
}
