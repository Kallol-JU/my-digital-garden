import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import InteractiveRobot from "../components/InteractiveRobot";
import { fetchWithCache, getCached } from "../utils/apiCache";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8080/api";

const formatMonthYear = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
};

const formatShortDate = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

// Extracts the first markdown image URL from project content for the preview card
const extractFirstImage = (markdown = "") => {
  const match = markdown.match(/!\[[^\]]*\]\(([^)]+)\)/);
  return match ? match[1] : null;
};

export default function Home() {
  const [writings, setWritings] = useState(
    () => getCached("writings")?.data || [],
  );
  const [projects, setProjects] = useState(
    () => getCached("projects")?.data || [],
  );
  const [timeline, setTimeline] = useState(
    () => getCached("timeline")?.data || [],
  );
  const [books, setBooks] = useState(() => getCached("books")?.data || []);
  const [loading, setLoading] = useState(
    () => !getCached("writings")?.data && !getCached("projects")?.data,
  );

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [wRes, pRes, tRes, bRes] = await Promise.allSettled([
          fetchWithCache("writings", `${API_URL}/writings`),
          fetchWithCache("projects", `${API_URL}/projects`),
          fetchWithCache("timeline", `${API_URL}/timeline`),
          fetchWithCache("books", `${API_URL}/books`),
        ]);

        if (wRes.status === "fulfilled" && Array.isArray(wRes.value)) {
          setWritings(wRes.value);
        }
        if (pRes.status === "fulfilled" && Array.isArray(pRes.value)) {
          setProjects(pRes.value);
        }
        if (tRes.status === "fulfilled" && Array.isArray(tRes.value)) {
          setTimeline(tRes.value);
        }
        if (bRes.status === "fulfilled" && Array.isArray(bRes.value)) {
          setBooks(bRes.value);
        }
      } catch (err) {
        console.error("Failed to load homepage data:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchAll();
  }, []);

  return (
    <div className="space-y-20 pb-8">
      {/* 1. HERO SECTION */}
      <section className="pt-4 sm:pt-8">
        <div className="flex flex-col sm:flex-row items-center sm:items-center gap-8 sm:gap-12">
          {/* Left Interactive 3D Robot */}
          <div className="flex items-center justify-center shrink-0">
            <InteractiveRobot />
          </div>

          {/* Right Bio */}
          <div className="text-center sm:text-left">
            <h1 className="text-4xl sm:text-5xl font-normal tracking-tight text-ink">
              Kallol
            </h1>
            <p
              title="While I live, I conquer"
              className="text-xs sm:text-sm italic text-sepia/90 mt-1.5 mb-4 tracking-wide"
            >
              Dum vivo, vinco.{" "}
              <span className="not-italic text-[11px] text-muted/75">
                — while I live, I conquer
              </span>
            </p>
            <div className="space-y-1.5 text-sm sm:text-[15px] leading-relaxed text-ink/90">
              <p>I like robots and AI.</p>
              <p>
                Final year CSE student at{" "}
                <a
                  href="https://gcect.ac.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-stone-300 underline-offset-4 hover:text-sepia hover:decoration-sepia transition-colors"
                >
                  GCECT, Kolkata
                </a>
                .
              </p>
              <p>
                Previously at{" "}
                <span className="underline decoration-stone-300 underline-offset-4">
                  InAmigos , Solacc
                </span>
                .
              </p>
            </div>
          </div>
        </div>

        {/* Social Icon Row */}
        <div className="mt-8 flex items-center justify-center gap-7 text-sepia">
          <a
            href="https://x.com/KallolM69942175"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="X"
            className="hover:text-ink transition-colors"
          >
            <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
          </a>
          <a
            href="https://www.linkedin.com/in/kallol-mukherjee-444124389"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="LinkedIn"
            className="hover:text-ink transition-colors"
          >
            <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
              <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
            </svg>
          </a>
          {/* <a
            href="https://www.instagram.com/whomukherjee/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram"
            className="hover:text-ink transition-colors"
          >
            <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
              <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z" />
            </svg>
          </a> */}
          <a
            href="https://github.com/Kallol-JU"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
            className="hover:text-ink transition-colors"
          >
            <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
              <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2z" />
            </svg>
          </a>
        </div>
      </section>

      {/* 2. SELECTED WRITING SECTION */}
      <section>
        <div className="w-8 border-t border-sepia/40 mb-3" />
        <h2 className="text-2xl italic font-normal text-sepia">
          Selected writing{" "}
          <span className="not-italic text-xs font-sans text-muted/70">
            ({loading && writings.length === 0 ? "…" : writings.length})
          </span>
        </h2>
        <p className="text-xs italic text-muted mt-1 mb-8">
          Random thoughts and blogs — written by me.
        </p>

        {loading && writings.length === 0 ? (
          <p className="text-xs italic text-muted">Loading writings...</p>
        ) : (
          <div className="space-y-7">
            {writings.slice(0, 3).map((post) => (
              <Link
                key={post.slug}
                to={`/writings/${post.slug}`}
                className="group block"
              >
                <h3 className="text-xl font-normal text-ink group-hover:text-sepia transition-colors">
                  {post.title}
                </h3>
                {post.description && (
                  <p className="text-sm text-ink/75 mt-1">{post.description}</p>
                )}
                <span className="inline-block text-xs italic text-sepia/80 mt-1.5">
                  {formatShortDate(post.date || post.createdAt)}
                </span>
              </Link>
            ))}
          </div>
        )}

        <div className="mt-7">
          <Link
            to="/writings"
            className="text-xs italic text-sepia hover:text-ink transition-colors"
          >
            All writings →
          </Link>
        </div>
      </section>

      {/* 3. PROJECTS SECTION */}
      <section>
        <div className="w-8 border-t border-sepia/40 mb-3" />
        <h2 className="text-2xl italic font-normal text-sepia">
          Projects{" "}
          <span className="not-italic text-xs font-sans text-muted/70">
            ({loading && projects.length === 0 ? "…" : projects.length})
          </span>
        </h2>
        <p className="text-xs italic text-muted mt-1 mb-8">
          Logs of experiments and builds.
        </p>

        {loading && projects.length === 0 ? (
          <p className="text-xs italic text-muted">Loading projects...</p>
        ) : (
          <div className="space-y-9">
            {projects.slice(0, 3).map((project) => {
              const previewImg = extractFirstImage(project.content);
              return (
                <Link
                  key={project.slug}
                  to={`/projects/${project.slug}`}
                  className="group flex flex-col sm:flex-row gap-5 items-start"
                >
                  {/* Thumbnail */}
                  <div className="w-full sm:w-44 aspect-[16/10] rounded-[3px] border border-stone-200/80 bg-white overflow-hidden shrink-0 shadow-sm">
                    {previewImg ? (
                      <img
                        src={previewImg}
                        alt={project.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs italic text-muted bg-stone-50">
                        {project.title}
                      </div>
                    )}
                  </div>

                  {/* Details */}
                  <div className="flex-1">
                    <span className="text-[11px] italic text-sepia/80 block mb-0.5">
                      {formatMonthYear(project.createdAt)}
                    </span>
                    <h3 className="text-xl font-normal text-ink group-hover:text-sepia transition-colors">
                      {project.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-ink/75 mt-1 leading-relaxed">
                      {project.description}
                    </p>
                    {Array.isArray(project.techStack) &&
                      project.techStack.length > 0 && (
                        <p className="text-[11px] italic text-muted/80 mt-2">
                          {project.techStack.join(" · ")}
                        </p>
                      )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        <div className="mt-8">
          <Link
            to="/projects"
            className="text-xs italic text-sepia hover:text-ink transition-colors"
          >
            All projects →
          </Link>
        </div>
      </section>

      {/* 4. UPDATES (TIMELINE) SECTION */}
      <section>
        <div className="w-8 border-t border-sepia/40 mb-3" />
        <h2 className="text-2xl italic font-normal text-sepia">Updates</h2>
        <p className="text-xs italic text-muted mt-1 mb-8">
          Big and small updates from my life.
        </p>

        {loading && timeline.length === 0 ? (
          <p className="text-xs italic text-muted">Loading updates...</p>
        ) : (
          <div className="space-y-0">
            {timeline.slice(0, 4).map((event, idx, arr) => {
              const isFirst = idx === 0;
              const isLast = idx === arr.length - 1;
              return (
                <div key={event._id} className="flex items-stretch gap-5">
                  {/* Date column */}
                  <div className="w-16 shrink-0 text-xs italic text-sepia/80 pt-0.5">
                    {formatMonthYear(event.date)}
                  </div>

                  {/* Vertical line + Node */}
                  <div className="relative flex flex-col items-center">
                    <span
                      className={`w-2 h-2 rounded-full mt-1.5 z-10 ${
                        isFirst
                          ? "bg-sepia"
                          : "bg-[#fbfaf8] border border-sepia/70"
                      }`}
                    />
                    {!isLast && (
                      <span className="w-[1px] flex-1 bg-stone-300/80 my-0.5" />
                    )}
                  </div>

                  {/* Event text */}
                  <div className="pb-6 flex-1">
                    <div className="text-sm sm:text-[15px] text-ink">
                      {event.link ? (
                        <a
                          href={event.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-sepia transition-colors"
                        >
                          {event.title}{" "}
                          <span className="text-sepia/70 text-xs">↗</span>
                        </a>
                      ) : (
                        event.title
                      )}
                    </div>
                    {event.description && (
                      <p className="text-xs text-muted mt-0.5">
                        {event.description}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-3">
          <Link
            to="/timeline"
            className="text-xs italic text-sepia hover:text-ink transition-colors"
          >
            Full timeline →
          </Link>
        </div>
      </section>

      {/* 5. LIBRARY PREVIEW SECTION */}
      {books.length > 0 && (
        <section>
          <div className="w-8 border-t border-sepia/40 mb-3" />
          <h2 className="text-2xl italic font-normal text-sepia">Library</h2>
          <p className="text-xs italic text-muted mt-1 mb-8">
            The latest books on my shelf.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-8">
            {books.slice(0, 4).map((book) => (
              <a
                key={book._id}
                href={book.goodreadsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col text-left"
              >
                <div className="pb-2 border-b border-stone-200">
                  <div className="w-full aspect-[2/3] overflow-visible">
                    <img
                      src={book.coverUrl}
                      alt={book.title}
                      loading="lazy"
                      className="w-full h-full object-cover rounded-[2px] shadow-md transition-all duration-300 ease-out origin-bottom-left group-hover:-translate-y-1.5 group-hover:translate-x-1 group-hover:rotate-2 group-hover:shadow-lg"
                    />
                  </div>
                </div>

                <div className="pt-2.5">
                  <span className="flex items-center gap-1.5 text-[11px] italic text-muted">
                    {book.status === "reading" ? (
                      <>
                        <span className="inline-block w-2 h-2 rounded-full border border-neutral-500 bg-gradient-to-r from-neutral-600 from-50% to-transparent to-50%" />
                        Reading
                      </>
                    ) : book.status === "read" ? (
                      <>✓ Read</>
                    ) : (
                      <>- {book.subStatus || "Gave up"}</>
                    )}
                  </span>
                  <h3 className="mt-1 text-sm text-ink group-hover:text-sepia transition-colors leading-snug">
                    {book.title}
                  </h3>
                  <p className="text-xs italic text-muted mt-0.5">
                    {book.author}
                  </p>
                </div>
              </a>
            ))}
          </div>

          <div className="mt-8">
            <Link
              to="/library"
              className="text-xs italic text-sepia hover:text-ink transition-colors"
            >
              The whole library →
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
