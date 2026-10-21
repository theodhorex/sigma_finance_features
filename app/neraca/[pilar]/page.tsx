import { notFound, redirect } from "next/navigation";
import { isValidPilar } from "../lib/validation";
import PilarPage from "../components/PilarPage";
import { buildRedirectUrl } from "@/app/aset/tabs";

export const instant = false;

type Params = Promise<{ pilar: string }>;
type SP = Promise<{ [key: string]: string | string[] | undefined }>;

export default async function Page({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SP;
}) {
  const { pilar } = await params;

  if (!isValidPilar(pilar)) {
    notFound();
  }

  if (pilar === "aset") {
    const sp = await searchParams;
    redirect(buildRedirectUrl("/aset", sp));
  }

  return <PilarPage pilar={pilar} searchParams={searchParams} />;
}
