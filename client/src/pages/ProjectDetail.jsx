import { useState, useEffect, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import axios from "axios";
import ReactMarkdown from "react-markdown";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8080/api";

const formatFullMonthYear = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
};

const estimateReadTime = (text = "") => {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
};

export default function ProjectDetail() {
  const { slug } = useParams();
  const [project, setProject] = useState(null);
  const [allProjects, setAllProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    window.scrollTo(0, 0);

    const fetchProjectAndList = async () => {
      setLoading(true);
      try {
        const listRes = await axios.get(`${API_URL}/projects`);
        const rawList = Array.isArray(listRes.data)
          ? listRes.data
          : listRes.data?.projects || [];

        const sorted = [...rawList].sort(
          (a, b) =>
            new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt),
        );
        setAllProjects(sorted);

        // Find the active project directly from the full list (or fallback to /:slug)
        let current = sorted.find((p) => p.slug === slug);
        if (!current) {
          const singleRes = await axios.get(`${API_URL}/projects/${slug}`);
          current = singleRes.data?.project || singleRes.data;
        }
        setProject(current || null);
      } catch (err) {
        console.error("Failed to fetch project:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchProjectAndList();
  }, [slug]);

  const { prevProject, nextProject, relatedProjects } = useMemo(() => {
    const idx = allProjects.findIndex((p) => p.slug === slug);
    const prev =
      idx >= 0 && idx < allProjects.length - 1 ? allProjects[idx + 1] : null;
    const next = idx > 0 ? allProjects[idx - 1] : null;
    const related = allProjects.filter((p) => p.slug !== slug).slice(0, 3);
    return { prevProject: prev, nextProject: next, relatedProjects: related };
  }, [allProjects, slug]);

  if (loading) {
    return (
      <p className="text-center text-xs italic text-muted py-16">
        Loading project...
      </p>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-16">
        <p className="text-sm italic text-muted mb-4">Project not found.</p>
        <Link to="/projects" className="text-xs italic text-sepia underline">
          ← Back to projects
        </Link>
      </div>
    );
  }

  const readMins = estimateReadTime(project.content);
  const tags = Array.isArray(project.techStack)
    ? project.techStack.map((t) => t.trim().toLowerCase())
    : [];

  // Support both liveUrl/demoUrl and githubUrl/repoUrl field names from your schema
  const liveLink =
    project.liveLink || project.liveUrl || project.demoUrl || project.link;
  const repoLink =
    project.githubLink ||
    project.githubUrl ||
    project.repoUrl ||
    project.github;

  return (
    <article className="pb-12">
      {/* Centered Editorial Project Header */}
      <header className="text-center mb-12">
        <h1 className="text-3xl sm:text-4xl font-normal tracking-tight text-ink leading-tight">
          {project.title}
        </h1>

        {project.description && (
          <p className="text-sm sm:text-base italic text-muted mt-3 max-w-lg mx-auto leading-relaxed">
            {project.description}
          </p>
        )}

        {/* Single-Line Metadata + Links Row */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs italic text-muted">
          <span className="whitespace-nowrap">
            {formatFullMonthYear(project.date || project.createdAt)}
          </span>
          <span>·</span>
          <span className="whitespace-nowrap">{readMins} min read</span>

          {tags.length > 0 && (
            <>
              <span>·</span>
              <span>{tags.join(", ")}</span>
            </>
          )}

          {liveLink && (
            <>
              <span>·</span>
              <a
                href={liveLink}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-stone-300 underline-offset-4 text-ink hover:text-sepia hover:decoration-sepia transition-colors"
              >
                link
              </a>
            </>
          )}

          {repoLink && (
            <>
              <span>·</span>
              <a
                href={repoLink}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-stone-300 underline-offset-4 text-ink hover:text-sepia hover:decoration-sepia transition-colors"
              >
                github
              </a>
            </>
          )}
        </div>

        <div className="w-10 border-t border-sepia/40 mx-auto mt-7" />
      </header>

      {/* Markdown Write-up Body */}
      <div className="text-[16px] sm:text-[17px] leading-[1.85] text-ink/90 space-y-6">
        <ReactMarkdown
          components={{
            h2: ({ children }) => (
              <div className="pt-4">
                <div className="w-6 border-t border-sepia/40 mb-2.5" />
                <h2 className="text-xl sm:text-2xl italic font-normal text-sepia mb-2">
                  {children}
                </h2>
              </div>
            ),
            h3: ({ children }) => (
              <h3 className="text-lg italic font-normal text-sepia pt-2">
                {children}
              </h3>
            ),
            p: ({ children }) => <p className="leading-[1.85]">{children}</p>,
            a: ({ href, children }) => (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-stone-300 underline-offset-4 hover:text-sepia hover:decoration-sepia transition-colors"
              >
                {children}
              </a>
            ),
            ul: ({ children }) => (
              <ul className="list-disc pl-5 space-y-2 marker:text-sepia">
                {children}
              </ul>
            ),
            ol: ({ children }) => (
              <ol className="list-decimal pl-5 space-y-2 marker:text-sepia">
                {children}
              </ol>
            ),
            blockquote: ({ children }) => (
              <blockquote className="border-l-2 border-sepia/50 pl-4 italic text-muted my-6">
                {children}
              </blockquote>
            ),
            code: ({ inline, children }) =>
              inline ? (
                <code className="px-1.5 py-0.5 text-sm font-mono bg-stone-200/60 rounded text-ink">
                  {children}
                </code>
              ) : (
                <pre className="p-4 rounded bg-[#f4f1ea] border border-stone-200/80 overflow-x-auto text-xs font-mono leading-relaxed my-6">
                  <code>{children}</code>
                </pre>
              ),
            img: ({ src, alt }) => (
              <figure className="my-8">
                <img
                  src={src}
                  alt={alt || ""}
                  className="w-full rounded-[3px] border border-stone-200/80 shadow-sm"
                />
                {alt && (
                  <figcaption className="text-center text-xs italic text-muted mt-2">
                    {alt}
                  </figcaption>
                )}
              </figure>
            ),
          }}
        >
          {project.content}
        </ReactMarkdown>
      </div>

      {/* Related Projects Section */}
      {relatedProjects.length > 0 && (
        <section className="mt-16">
          <div className="w-8 border-t border-sepia/40 mb-3" />
          <h2 className="text-xl italic font-normal text-sepia mb-4">
            Related projects
          </h2>
          <ul className="space-y-2.5 text-sm">
            {relatedProjects.map((item) => (
              <li key={item.slug} className="flex items-center gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-sepia/70 shrink-0" />
                <Link
                  to={`/projects/${item.slug}`}
                  className="underline decoration-stone-300 underline-offset-4 text-ink hover:text-sepia hover:decoration-sepia transition-colors"
                >
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Previous / Next & All Projects Navigation */}
      <div className="mt-16 pt-8">
        <div className="w-10 border-t border-sepia/40 mx-auto mb-10" />

        <div className="flex items-start justify-between gap-6">
          <div>
            {prevProject && (
              <Link
                to={`/projects/${prevProject.slug}`}
                className="group block"
              >
                <span className="text-xs italic text-sepia block mb-1">
                  ← Previous
                </span>
                <span className="text-base sm:text-lg text-ink group-hover:text-sepia transition-colors">
                  {prevProject.title}
                </span>
              </Link>
            )}
          </div>

          <div className="text-right">
            {nextProject && (
              <Link
                to={`/projects/${nextProject.slug}`}
                className="group block"
              >
                <span className="text-xs italic text-sepia block mb-1">
                  Next →
                </span>
                <span className="text-base sm:text-lg text-ink group-hover:text-sepia transition-colors">
                  {nextProject.title}
                </span>
              </Link>
            )}
          </div>
        </div>

        <div className="text-center mt-10">
          <Link
            to="/projects"
            className="text-xs italic text-sepia hover:text-ink transition-colors"
          >
            All projects
          </Link>
        </div>
      </div>
    </article>
  );
}
