import { notFound, redirect } from "next/navigation";
import { resolvePilarRedirect } from "../lib/redirect";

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
  const sp = await searchParams;

  const target = resolvePilarRedirect(pilar, sp);
  if (!target) {
    notFound();
  }

  redirect(target);
}
