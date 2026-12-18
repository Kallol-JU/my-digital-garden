import { useState, useEffect } from "react";
import { Link, useLocation, Outlet } from "react-router-dom";
import { Snowflake } from "lucide-react";

const NAV_ITEMS = [
  {
    num: "01",
    title: "Writings",
    subtitle: "Essays, notes, and things I learn the hard way.",
    path: "/writings",
  },
  {
    num: "02",
    title: "Projects",
    subtitle: "Experiments and builds, with write-ups.",
    path: "/projects",
  },
  {
    num: "03",
    title: "Library",
    subtitle: "Books I'm reading and have read.",
    path: "/library",
  },
  {
    num: "04",
    title: "Timeline",
    subtitle: "Moments and milestones, year by year.",
    path: "/timeline",
  },
  {
    num: "05",
    title: "List 100",
    subtitle: "Things I want to do before I turn 100.",
    path: "/list100",
  },
  {
    num: "06",
    title: "Resume",
    subtitle: "A story, not a traditional resume.",
    path: "/resume",
  },
];

const ELSEWHERE_LINKS = [
  { label: "X", href: "https://x.com/KallolM69942175" },
  { label: "GitHub", href: "https://github.com/Kallol-JU" },
  { label: "LinkedIn", href: "https://linkedin.com" },
  { label: "Instagram", href: "https://instagram.com" },
];

export default function Layout({ children, onOpenAI, snowEnabled = true, onToggleSnow }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [hoveredItem, setHoveredItem] = useState(null);
  const location = useLocation();

  // Close overlay automatically on route change
  useEffect(() => {
    setMenuOpen(false);
    setHoveredItem(null);
  }, [location.pathname]);

  // Close on Escape key & lock body scroll while open
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    if (menuOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <div className="min-h-screen flex flex-col justify-between text-[#1c1917] selection:bg-[#8c6d46]/15 selection:text-[#1c1917]">
      {/* Top Minimalist Header */}
      <header className="w-full max-w-3xl mx-auto px-6 pt-8 pb-4 flex items-center justify-between">
        <Link
          to="/"
          className="text-lg font-normal tracking-tight text-[#1c1917] hover:text-[#8c6d46] transition-colors"
        >
          Kallol
        </Link>

        <div className="flex items-center gap-4">
          {onToggleSnow && (
            <button
              type="button"
              onClick={onToggleSnow}
              aria-label={snowEnabled ? "Pause snow" : "Turn on snow"}
              aria-pressed={snowEnabled}
              title={snowEnabled ? "Pause snow" : "Turn on snow"}
              className={`p-1 -m-1 transition-all duration-300 cursor-pointer ${
                snowEnabled
                  ? "text-[#7c8fa6] hover:text-[#1c1917]"
                  : "text-[#6b665f]/40 hover:text-[#6b665f]"
              }`}
            >
              <Snowflake className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          )}

          <button
            onClick={() => setMenuOpen(true)}
            aria-label="Open site index"
            className="group inline-flex items-center gap-2 text-xs italic text-[#6b665f] hover:text-[#1c1917] transition-colors cursor-pointer"
          >
            <span className="inline-flex flex-col gap-[3px] w-3">
              <span className="h-[1px] w-full bg-current transition-transform duration-300 group-hover:translate-x-0.5" />
              <span className="h-[1px] w-2/3 bg-current transition-all duration-300 group-hover:w-full" />
            </span>
            <span>index</span>
          </button>
        </div>
      </header>

      {/* Main Page Content */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-6 py-6">
        {children || <Outlet />}
      </main>

      {/* Editorial Footer */}
      <footer className="w-full max-w-2xl mx-auto px-6 pt-12 pb-10 text-center">
        <div className="w-10 border-t border-[#8c6d46]/35 mx-auto mb-6" />

        <p className="text-sm text-[#8c6d46] mb-3">Kallol&apos;s Garden</p>

        <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs italic text-[#1c1917]/80 mb-4">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className="hover:text-[#8c6d46] transition-colors"
            >
              {item.title}
            </Link>
          ))}
        </nav>

        <p className="text-[11px] italic text-[#6b665f]">
          got an ai agent? give it{" "}
          <a
            href="/llms.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-stone-300 underline-offset-4 hover:text-[#8c6d46] transition-colors"
          >
            this
          </a>{" "}
          and ask about me.
        </p>
      </footer>

      {/* --- FULL-SCREEN FROSTED EDITORIAL INDEX OVERLAY --- */}
      <div
        aria-hidden={!menuOpen}
        className={`fixed inset-0 z-50 transition-all duration-300 ease-out ${
          menuOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      >
        {/* Translucent Warm-Paper Frosted Backdrop */}
        <div
          onClick={() => setMenuOpen(false)}
          className="absolute inset-0 bg-[#fbfaf8]/90 backdrop-blur-md"
        />

        {/* Subtle Oversized Ghost Watermark on Hover (like mentor's overlay) */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-end pr-8 sm:pr-24 overflow-hidden select-none">
          <span
            className={`font-serif text-6xl sm:text-8xl md:text-9xl italic text-[#8c6d46]/[0.07] transition-all duration-500 ease-out ${
              hoveredItem
                ? "opacity-100 translate-y-0 scale-100"
                : "opacity-0 translate-y-3 scale-95"
            }`}
          >
            {hoveredItem || ""}
          </span>
        </div>

        {/* Overlay Scrollable Container */}
        <div className="relative z-10 h-full overflow-y-auto">
          <div className="w-full max-w-3xl mx-auto px-6 pt-8 pb-14">
            {/* Overlay Top Bar */}
            <div className="flex items-center justify-between mb-12 sm:mb-14">
              <Link
                to="/"
                onClick={() => setMenuOpen(false)}
                className="text-lg font-normal tracking-tight text-[#1c1917] hover:text-[#8c6d46] transition-colors"
              >
                Kallol
              </Link>

              <button
                onClick={() => setMenuOpen(false)}
                aria-label="Close site index"
                className="p-2 -mr-2 text-[#6b665f] hover:text-[#1c1917] transition-all duration-300 hover:rotate-90 cursor-pointer"
              >
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            {/* Numbered Editorial Navigation Rows (01 - 06) */}
            <div className="max-w-xl mx-auto">
              <nav className="space-y-6 sm:space-y-7">
                {NAV_ITEMS.map((item, idx) => {
                  const isCurrent = location.pathname === item.path;
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onMouseEnter={() => setHoveredItem(item.title)}
                      onMouseLeave={() => setHoveredItem(null)}
                      style={{
                        transitionDelay: menuOpen ? `${idx * 35}ms` : "0ms",
                      }}
                      className={`group flex items-baseline justify-between gap-4 transition-all duration-300 ${
                        menuOpen
                          ? "opacity-100 translate-y-0"
                          : "opacity-0 translate-y-2"
                      }`}
                    >
                      <div className="flex items-baseline gap-5 sm:gap-7">
                        <span
                          className={`text-[11px] italic font-serif transition-colors duration-300 ${
                            isCurrent
                              ? "text-[#8c6d46]"
                              : "text-[#6b665f]/70 group-hover:text-[#8c6d46]"
                          }`}
                        >
                          {item.num}
                        </span>

                        <div className="transition-transform duration-300 ease-out group-hover:translate-x-2">
                          <h2
                            className={`text-2xl sm:text-[28px] font-normal leading-tight transition-colors duration-300 ${
                              isCurrent
                                ? "text-[#8c6d46]"
                                : "text-[#1c1917] group-hover:text-[#8c6d46]"
                            }`}
                          >
                            {item.title}
                          </h2>
                          <p className="text-xs italic text-[#6b665f] mt-1">
                            {item.subtitle}
                          </p>
                        </div>
                      </div>

                      {/* Subtle Gliding Arrow on Hover */}
                      <span className="text-sm text-[#8c6d46] opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 ease-out">
                        →
                      </span>
                    </Link>
                  );
                })}
              </nav>

              {/* Hairline Divider */}
              <div className="border-t border-stone-200/80 my-10" />

              {/* Bottom Two-Column Directory: Experiments & Elsewhere */}
              <div className="grid grid-cols-2 gap-8 pl-9 sm:pl-12 text-xs">
                <div>
                  <h3 className="italic text-[#8c6d46] mb-3.5 font-normal">
                    Experiments
                  </h3>
                  <ul className="space-y-2.5 text-[#1c1917]/85">
                    <li>
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          if (onOpenAI) {
                            onOpenAI();
                          } else {
                            window.dispatchEvent(
                              new CustomEvent("open-garden-ai"),
                            );
                          }
                        }}
                        className="group inline-flex items-center gap-1.5 hover:text-[#8c6d46] transition-colors cursor-pointer"
                      >
                        <span className="w-1 h-1 rounded-full bg-[#8c6d46] opacity-0 group-hover:opacity-100 transition-opacity" />
                        <span className="group-hover:translate-x-0.5 transition-transform">
                          Talk to my AI
                        </span>
                      </button>
                    </li>
                    <li>
                      <Link
                        to="/projects/puja-map"
                        className="group inline-flex items-center gap-1.5 hover:text-[#8c6d46] transition-colors"
                      >
                        <span className="w-1 h-1 rounded-full bg-[#8c6d46] opacity-0 group-hover:opacity-100 transition-opacity" />
                        <span className="group-hover:translate-x-0.5 transition-transform">
                          Puja-Map
                        </span>
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/projects/doctor-strange-portal"
                        className="group inline-flex items-center gap-1.5 hover:text-[#8c6d46] transition-colors"
                      >
                        <span className="w-1 h-1 rounded-full bg-[#8c6d46] opacity-0 group-hover:opacity-100 transition-opacity" />
                        <span className="group-hover:translate-x-0.5 transition-transform">
                          Dr. Strange AR
                        </span>
                      </Link>
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="italic text-[#8c6d46] mb-3.5 font-normal">
                    Elsewhere
                  </h3>
                  <ul className="space-y-2.5 text-[#1c1917]/85">
                    {ELSEWHERE_LINKS.map((ext) => (
                      <li key={ext.label}>
                        <a
                          href={ext.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group inline-flex items-center gap-1.5 hover:text-[#8c6d46] transition-colors"
                        >
                          <span className="w-1 h-1 rounded-full bg-[#8c6d46] opacity-0 group-hover:opacity-100 transition-opacity" />
                          <span className="group-hover:translate-x-0.5 transition-transform">
                            {ext.label}
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
