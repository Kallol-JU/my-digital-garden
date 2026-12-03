import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8080/api";

const formatMonthYear = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
};

// Automatically grabs coverImage/image field OR the first ![alt](url) image inside project markdown
const getProjectPreview = (project) => {
  if (project.coverImage) return project.coverImage;
  if (project.image) return project.image;
  if (typeof project.content === "string") {
    const match = project.content.match(/!\[[^\]]*\]\(([^)]+)\)/);
    if (match) return match[1];
  }
  return null;
};

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [selectedTag, setSelectedTag] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const res = await axios.get(`${API_URL}/projects`);
        const sorted = [...(res.data || [])].sort(
          (a, b) =>
            new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt),
        );
        setProjects(sorted);
      } catch (err) {
        console.error("Failed to load projects:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchProjects();
  }, []);

  // Build unique lowercase tag list sorted alphabetically (matching mentor's tag cloud)
  const allTags = useMemo(() => {
    const tagSet = new Set();
    projects.forEach((proj) => {
      if (Array.isArray(proj.techStack)) {
        proj.techStack.forEach((tag) => {
          if (tag && tag.trim()) tagSet.add(tag.trim().toLowerCase());
        });
      }
    });
    return Array.from(tagSet).sort((a, b) => a.localeCompare(b));
  }, [projects]);

  const filteredProjects = useMemo(() => {
    if (selectedTag === "all") return projects;
    return projects.filter(
      (proj) =>
        Array.isArray(proj.techStack) &&
        proj.techStack.some((t) => t && t.trim().toLowerCase() === selectedTag),
    );
  }, [projects, selectedTag]);

  return (
    <div className="pb-12">
      {/* Centered Header */}
      <header className="text-center mb-10">
        <h1 className="text-3xl sm:text-4xl font-normal tracking-tight text-ink">
          Projects{" "}
          <span className="text-xs font-sans text-muted/70">
            ({projects.length})
          </span>
        </h1>
        <p className="text-xs sm:text-sm italic text-muted mt-2">
          Logs of experiments and builds.
        </p>
        <div className="w-10 border-t border-sepia/40 mx-auto mt-6" />
      </header>

      {/* Centered Lowercase Italic Tag Filter */}
      {allTags.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2.5 max-w-xl mx-auto mb-14 text-xs italic">
          <button
            onClick={() => setSelectedTag("all")}
            className={`pb-0.5 transition-colors cursor-pointer ${
              selectedTag === "all"
                ? "text-ink border-b border-sepia font-medium"
                : "text-muted hover:text-sepia"
            }`}
          >
            all
          </button>

          {allTags.map((tag) => {
            const isActive = selectedTag === tag;
            return (
              <button
                key={tag}
                onClick={() => setSelectedTag(tag)}
                className={`pb-0.5 transition-colors cursor-pointer ${
                  isActive
                    ? "text-ink border-b border-sepia font-medium"
                    : "text-muted hover:text-sepia"
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
      )}

      {/* Editorial Project List */}
      {loading ? (
        <p className="text-center text-xs italic text-muted">
          Loading projects...
        </p>
      ) : filteredProjects.length === 0 ? (
        <p className="text-center text-sm italic text-muted">
          No projects found for this filter.
        </p>
      ) : (
        <div className="space-y-12">
          {filteredProjects.map((project) => {
            const previewImg = getProjectPreview(project);
            const tags = Array.isArray(project.techStack)
              ? project.techStack.map((t) => t.trim().toLowerCase())
              : [];

            return (
              <Link
                key={project.slug}
                to={`/projects/${project.slug}`}
                className="group flex flex-col sm:flex-row gap-6 items-start"
              >
                {/* Left Thumbnail Column (maintains consistent column alignment even if no image) */}
                <div className="w-full sm:w-48 shrink-0">
                  {previewImg ? (
                    <div className="w-full aspect-[16/10] rounded-[3px] border border-stone-200/80 bg-[#f4f1ea] overflow-hidden shadow-sm">
                      <img
                        src={previewImg}
                        alt={project.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                  ) : (
                    <div className="hidden sm:block w-full aspect-[16/10] rounded-[3px] bg-stone-200/35" />
                  )}
                </div>

                {/* Right Editorial Details Column */}
                <div className="flex-1">
                  <span className="block text-[11px] italic text-sepia/80 mb-1">
                    {formatMonthYear(project.date || project.createdAt)}
                  </span>

                  <h2 className="text-xl sm:text-[22px] font-normal text-ink group-hover:text-sepia transition-colors leading-snug">
                    {project.title}
                  </h2>

                  {project.description && (
                    <p className="text-xs sm:text-sm text-ink/75 mt-1.5 leading-relaxed">
                      {project.description}
                    </p>
                  )}

                  {tags.length > 0 && (
                    <p className="text-[11px] italic text-sepia/75 mt-2.5">
                      {tags.join(" · ")}
                    </p>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
