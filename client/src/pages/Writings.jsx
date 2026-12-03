import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8080/api";

const formatShortDate = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

const getPostYear = (post) => {
  const d = new Date(post.date || post.createdAt);
  return Number.isNaN(d.getTime()) ? "2026" : String(d.getFullYear());
};

export default function Writings() {
  const [writings, setWritings] = useState([]);
  const [selectedYear, setSelectedYear] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchWritings = async () => {
      try {
        const res = await axios.get(`${API_URL}/writings`);
        const sorted = [...(res.data || [])].sort(
          (a, b) =>
            new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt),
        );
        setWritings(sorted);

        // Automatically select the most recent year if posts exist
        if (sorted.length > 0) {
          setSelectedYear(getPostYear(sorted[0]));
        }
      } catch (err) {
        console.error("Failed to load writings:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchWritings();
  }, []);

  // Group counts by year (e.g., [{ year: "2026", count: 2 }, ...])
  const yearTabs = useMemo(() => {
    const counts = {};
    writings.forEach((post) => {
      const yr = getPostYear(post);
      counts[yr] = (counts[yr] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => Number(b[0]) - Number(a[0]))
      .map(([year, count]) => ({ year, count }));
  }, [writings]);

  const filteredWritings = useMemo(() => {
    if (selectedYear === "all" || yearTabs.length <= 1) return writings;
    return writings.filter((post) => getPostYear(post) === selectedYear);
  }, [writings, selectedYear, yearTabs]);

  return (
    <div className="pb-12">
      {/* Centered Header */}
      <header className="text-center mb-10">
        <h1 className="text-3xl sm:text-4xl font-normal tracking-tight text-ink">
          Writings{" "}
          <span className="text-xs font-sans text-muted/70">
            ({writings.length})
          </span>
        </h1>
        <p className="text-xs sm:text-sm italic text-muted mt-2">
          Random thoughts and blogs — written by me.
        </p>
        <div className="w-10 border-t border-sepia/40 mx-auto mt-6" />
      </header>

      {/* Year Filter Tabs */}
      {yearTabs.length > 0 && (
        <div className="flex items-center justify-center gap-6 mb-12 text-xs italic">
          {yearTabs.map(({ year, count }) => {
            const isActive = selectedYear === year;
            return (
              <button
                key={year}
                onClick={() => setSelectedYear(year)}
                className={`pb-1 transition-colors cursor-pointer ${
                  isActive
                    ? "text-sepia border-b border-sepia"
                    : "text-muted hover:text-ink"
                }`}
              >
                {year} ({count})
              </button>
            );
          })}
          {yearTabs.length > 1 && (
            <button
              onClick={() => setSelectedYear("all")}
              className={`pb-1 transition-colors cursor-pointer ${
                selectedYear === "all"
                  ? "text-sepia border-b border-sepia"
                  : "text-muted hover:text-ink"
              }`}
            >
              All ({writings.length})
            </button>
          )}
        </div>
      )}

      {/* Editorial Writings List */}
      {loading ? (
        <p className="text-center text-xs italic text-muted">
          Loading writings...
        </p>
      ) : filteredWritings.length === 0 ? (
        <p className="text-center text-sm italic text-muted">
          No writings published yet.
        </p>
      ) : (
        <div className="space-y-9">
          {filteredWritings.map((post) => (
            <Link
              key={post.slug}
              to={`/writings/${post.slug}`}
              className="group block"
            >
              <h2 className="text-xl sm:text-[22px] font-normal text-ink group-hover:text-sepia transition-colors leading-snug">
                {post.title}
              </h2>

              {post.description && (
                <p className="text-sm text-ink/75 mt-1 leading-relaxed">
                  {post.description}
                </p>
              )}

              <div className="mt-1.5 flex items-center gap-2 text-xs italic text-sepia/80">
                <span>{formatShortDate(post.date || post.createdAt)}</span>
                {post.tag && (
                  <>
                    <span>·</span>
                    <span>{post.tag}</span>
                  </>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
