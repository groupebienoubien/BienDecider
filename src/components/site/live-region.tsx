"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

const AnnouncementContext = createContext<((text: string) => void) | null>(null);

export function LiveRegion({ children }: { children: ReactNode }) {
  const [announcement, announce] = useState("");

  return (
    <AnnouncementContext value={announce}>
      <div aria-atomic="true" aria-live="polite" className="sr-only">{announcement}</div>
      {children}
    </AnnouncementContext>
  );
}

export function useAnnounce() {
  const announce = useContext(AnnouncementContext);
  if (!announce) throw new Error("useAnnounce requires LiveRegion");
  return announce;
}
