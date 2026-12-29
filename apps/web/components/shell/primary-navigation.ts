import {
  KocteauHomeIcon,
  KocteauLibraryIcon,
  KocteauReviewsIcon,
  KocteauSearchIcon,
} from "@/components/icons/kocteau-icons";

export function isWithin(pathname: string, root: string) {
  return pathname === root || pathname.startsWith(`${root}/`);
}

export function primaryNavigation(pathname: string, isAuthenticated: boolean) {
  const homeUrl = isAuthenticated ? "/" : "/home";
  const section = pathname.split("/", 2)[1] ?? "";
  const home = {
    title: isAuthenticated ? "Feed" : "Home",
    url: homeUrl,
    icon: KocteauHomeIcon,
    isActive: pathname === homeUrl,
  };
  const search = {
    title: "Search",
    url: "/search",
    icon: KocteauSearchIcon,
    isActive: ["search", "track", "tracks", "album", "albums", "artist", "artists"].includes(section),
  };
  const reviews = {
    title: "Reviews",
    url: "/reviews",
    icon: KocteauReviewsIcon,
    isActive: section === "reviews" || section === "review",
  };
  const library = {
    title: "Library",
    url: "/library",
    icon: KocteauLibraryIcon,
    isActive: section === "library" || section === "saved",
  };

  const reading = isAuthenticated ? [reviews, library] : [reviews];
  return {
    home,
    search,
    sidebar: [home, search, ...reading],
    tabs: [home, ...reading],
  };
}
