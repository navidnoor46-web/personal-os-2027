import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "سیستم عامل شخصی ۲۰۲۷",
    short_name: "سیستم عامل من",
    description: "برنامه‌ریز پروژه‌محور و انگیزشی با اتوماسیون ایجنت‌ها، حسابداری و فیتنس",
    lang: "fa",
    dir: "rtl",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#09090b",
    theme_color: "#09090b",
    categories: ["productivity", "finance", "health"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "برنامه‌ریزی امروز", url: "/planner" },
      { name: "حسابداری", url: "/finance" },
      { name: "فیتنس", url: "/fitness" },
    ],
  };
}
