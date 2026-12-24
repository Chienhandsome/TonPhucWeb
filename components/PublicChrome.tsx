"use client";
import { usePathname } from "next/navigation";
import SiteHeader, { SiteFooter } from "./SiteHeader";
import ChatWidget from "./chat/ChatWidget";
import SiteStats from "./SiteStats";
export default function PublicChrome({
  position,
}: {
  position: "header" | "footer";
}) {
  const path = usePathname();
  if (path === "/admin" || path.startsWith("/admin/")) return null;
  return position === "header" ? (
    <SiteHeader />
  ) : (
    <>
      <SiteFooter />
      <ChatWidget />
      <SiteStats />
    </>
  );
}
