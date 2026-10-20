import { getNavigation } from "@/lib/api";
import NavGroups from "./NavGroups";

export default async function SidebarNav() {
  const { groups } = await getNavigation();
  return <NavGroups groups={groups} />;
}
