import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const SITE = "https://vexai.win";
const DEFAULT_DESC =
  "Tell us your startup idea. Five AI advisors check real competitors and tell you whether to build it or kill it. Free, no signup.";

type Meta = { title?: string; description?: string; index: boolean };

// Pages that set their own title (/waitlist, /r/:id) are left alone: only canonical and robots are set there.
function metaFor(path: string): Meta {
  if (path === "/") return { title: "Vex: free AI startup idea validator. Build it or kill it.", description: DEFAULT_DESC, index: true };
  if (path === "/sample")
    return {
      title: "Sample startup idea report | Vex",
      description: "See a full Vex report: the verdict, four scores, top risks, real competitors, the five-advisor debate, a roadmap and a launch plan.",
      index: true,
    };
  if (path === "/privacy") return { title: "Privacy policy | Vex", index: true };
  if (path === "/terms") return { title: "Terms of service | Vex", index: true };
  if (path === "/cookies") return { title: "Cookie policy | Vex", index: true };
  if (path === "/waitlist" || path.startsWith("/r/")) return { index: true };
  if (path === "/ideas") return { title: "My ideas | Vex", index: false };
  if (path === "/auth" || path.startsWith("/auth/")) return { title: "Sign in | Vex", index: false };
  if (path.startsWith("/admin") || path.startsWith("/idea/")) return { index: false };
  return { index: false };
}

function setTag(selector: string, create: () => HTMLElement, attr: string, value: string) {
  let el = document.head.querySelector(selector) as HTMLElement | null;
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

const RouteMeta = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
    const meta = metaFor(path);
    if (meta.title) document.title = meta.title;
    if (meta.description) {
      setTag('meta[name="description"]', () => Object.assign(document.createElement("meta"), { name: "description" }), "content", meta.description);
    }
    setTag('meta[name="robots"]', () => Object.assign(document.createElement("meta"), { name: "robots" }), "content",
      meta.index ? "index, follow, max-image-preview:large" : "noindex, nofollow");
    setTag('link[rel="canonical"]', () => Object.assign(document.createElement("link"), { rel: "canonical" }), "href", SITE + path);
  }, [pathname]);

  return null;
};

export default RouteMeta;
