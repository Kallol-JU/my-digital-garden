import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import ChatWidget from "./ChatWidget";
import { Outlet } from "react-router-dom";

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

export default function Layout({ children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  // Close index overlay automatically on route change
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // Prevent background scrolling when index menu is open
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "unset";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [menuOpen]);

  const openChatWidget = () => {
    setMenuOpen(false);
    // Triggers the floating ChatWidget button if present
    const chatBtn = document.querySelector("[data-chat-trigger]");
    if (chatBtn) chatBtn.click();
  };

  return (
    <div className="min-h-screen flex flex-col text-ink selection:bg-[#8c6d46]/15 selection:text-ink">
      {/* Top Minimalist Header */}
      <header className="w-full max-w-2xl mx-auto px-6 pt-8 pb-6 flex items-center justify-between">
        <Link
          to="/"
          className="text-lg tracking-normal text-ink hover:text-sepia transition-colors"
        >
          Kallol
        </Link>

        <button
          onClick={() => setMenuOpen(true)}
          aria-label="Open index menu"
          className="flex items-center gap-2 text-sm italic text-muted hover:text-sepia transition-colors cursor-pointer"
        >
          <span className="inline-flex flex-col gap-[3px] w-3">
            <span className="h-[1px] w-full bg-current" />
            <span className="h-[1px] w-2/3 bg-current" />
          </span>
          <span>index</span>
        </button>
      </header>

      {/* Full-Screen Index Overlay */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 bg-[#fbfaf8]/95 backdrop-blur-sm overflow-y-auto animate-fade-in">
          <div className="max-w-2xl mx-auto px-6 pt-8 pb-16">
            {/* Overlay Top Bar */}
            <div className="flex items-center justify-between mb-12">
              <Link
                to="/"
                onClick={() => setMenuOpen(false)}
                className="text-lg text-ink hover:text-sepia transition-colors"
              >
                Kallol
              </Link>
              <button
                onClick={() => setMenuOpen(false)}
                aria-label="Close index menu"
                className="text-2xl leading-none text-sepia hover:text-ink transition-colors p-1 cursor-pointer"
              >
                ×
              </button>
            </div>

            {/* Numbered Navigation List */}
            <nav className="space-y-7">
              {NAV_ITEMS.map((item) => {
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className="group flex items-baseline justify-between py-1"
                  >
                    <div className="flex items-baseline gap-5">
                      <span className="text-xs italic text-sepia/75 w-4">
                        {item.num}
                      </span>
                      <div>
                        <div
                          className={`text-2xl sm:text-[26px] font-normal leading-tight transition-colors duration-200 ${
                            isActive
                              ? "text-sepia"
                              : "text-ink group-hover:text-sepia"
                          }`}
                        >
                          {item.title}
                        </div>
                        <p className="text-xs sm:text-sm italic text-muted mt-1">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>

                    <span className="text-sepia opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 text-base">
                      →
                    </span>
                  </Link>
                );
              })}
            </nav>

            {/* Bottom Two-Column Footer inside Index */}
            <div className="mt-14 pt-8 border-t border-stone-200/70 grid grid-cols-2 gap-8 max-w-md ml-9">
              <div>
                <h4 className="text-xs italic text-sepia mb-3">Experiments</h4>
                <ul className="space-y-2 text-sm text-ink">
                  <li>
                    <button
                      onClick={openChatWidget}
                      className="hover:text-sepia transition-colors text-left cursor-pointer"
                    >
                      Talk to my AI
                    </button>
                  </li>
                  <li>
                    <Link
                      to="/projects/puja-map"
                      className="hover:text-sepia transition-colors"
                    >
                      Puja-Map
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/projects/weather-gpt"
                      className="hover:text-sepia transition-colors"
                    >
                      WeatherGPT
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h4 className="text-xs italic text-sepia mb-3">Elsewhere</h4>
                <ul className="space-y-2 text-sm text-ink">
                  <li>
                    <a
                      href="https://x.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-sepia transition-colors"
                    >
                      X
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://github.com/Kallol-JU"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-sepia transition-colors"
                    >
                      GitHub
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://linkedin.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-sepia transition-colors"
                    >
                      LinkedIn
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-6 py-6">
        {children || <Outlet />}
      </main>

      {/* Editorial Footer */}
      <footer className="w-full max-w-2xl mx-auto px-6 pt-16 pb-12 text-center">
        <div className="w-10 border-t border-stone-300/80 mx-auto mb-8" />
        <p className="text-sm text-sepia mb-3">Kallol&apos;s Garden</p>

        <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs italic text-muted mb-4">
          <Link to="/writings" className="hover:text-sepia transition-colors">
            Writings
          </Link>
          <Link to="/projects" className="hover:text-sepia transition-colors">
            Projects
          </Link>
          <Link to="/library" className="hover:text-sepia transition-colors">
            Library
          </Link>
          <Link to="/timeline" className="hover:text-sepia transition-colors">
            Timeline
          </Link>
          <Link to="/list100" className="hover:text-sepia transition-colors">
            List 100
          </Link>
          <Link to="/resume" className="hover:text-sepia transition-colors">
            Resume
          </Link>
        </div>

        <p className="text-[11px] italic text-muted/80">
          got an ai agent? give it{" "}
          <a
            href="/llms.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-stone-300 hover:text-sepia transition-colors"
          >
            this
          </a>{" "}
          and ask about me.
        </p>
      </footer>

      <ChatWidget />
    </div>
  );
}
