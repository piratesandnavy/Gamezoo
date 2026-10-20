import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

type ProfileTab = "overview" | "collection" | "duels";

function tabFromSearch(search: string): ProfileTab {
  const tab = new URLSearchParams(search).get("tab");
  return tab === "duels" || tab === "collection" ? tab : "overview";
}

export function useProfileNavigation(ready: boolean) {
  const location = useLocation();
  const [profileTab, setProfileTab] = useState<ProfileTab>(() => tabFromSearch(location.search));

  useEffect(() => {
    setProfileTab(tabFromSearch(location.search));
  }, [location.search, location.key]);

  useEffect(() => {
    if (!location.hash || !ready) return;
    const id = location.hash.slice(1);
    let tries = 0;
    const timer = window.setInterval(() => {
      const element = document.getElementById(id);
      if (element || ++tries > 20) {
        window.clearInterval(timer);
        element?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 150);
    return () => window.clearInterval(timer);
  }, [location.hash, location.key, profileTab, ready]);

  return { profileTab, setProfileTab };
}