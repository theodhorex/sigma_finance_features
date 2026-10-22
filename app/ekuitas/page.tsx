import PilarPage from "@/app/neraca/components/PilarPage";

export const instant = false;

type SP = Promise<{ [key: string]: string | string[] | undefined }>;

export default function EkuitasPage({ searchParams }: { searchParams: SP }) {
  return <PilarPage pilar="ekuitas" searchParams={searchParams} basePath="/ekuitas" />;
}
