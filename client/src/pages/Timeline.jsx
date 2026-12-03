import { useState, useEffect, useMemo } from "react";
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8080/api";

const formatMonthYear = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
};

const getEventYear = (event) => {
  const d = new Date(event.date || event.createdAt);
  return Number.isNaN(d.getTime()) ? "2026" : String(d.getFullYear());
};

export default function Timeline() {
  const [events, setEvents] = useState([]);
  const [selectedYear, setSelectedYear] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTimeline = async () => {
      try {
        const res = await axios.get(`${API_URL}/timeline`);
        const raw = Array.isArray(res.data) ? res.data : res.data?.events || [];

        const sorted = [...raw].sort(
          (a, b) =>
            new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt),
        );
        setEvents(sorted);

        if (sorted.length > 0) {
          setSelectedYear(getEventYear(sorted[0]));
        }
      } catch (err) {
        console.error("Failed to load timeline:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchTimeline();
  }, []);

  // Build year tabs with counts (e.g., 2026 (2), 2025 (4)...)
  const yearTabs = useMemo(() => {
    const counts = {};
    events.forEach((ev) => {
      const yr = getEventYear(ev);
      counts[yr] = (counts[yr] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => Number(b[0]) - Number(a[0]))
      .map(([year, count]) => ({ year, count }));
  }, [events]);

  const filteredEvents = useMemo(() => {
    if (selectedYear === "all" || yearTabs.length <= 1) return events;
    return events.filter((ev) => getEventYear(ev) === selectedYear);
  }, [events, selectedYear, yearTabs]);

  return (
    <div className="pb-12">
      {/* Centered Header */}
      <header className="text-center mb-10">
        <h1 className="text-3xl sm:text-4xl font-normal tracking-tight text-ink">
          Timeline{" "}
          <span className="text-xs font-sans text-muted/70">
            ({events.length})
          </span>
        </h1>
        <p className="text-xs sm:text-sm italic text-muted mt-2">
          When and what I did.
        </p>
        <div className="w-10 border-t border-sepia/40 mx-auto mt-6" />
      </header>

      {/* Centered Year Filter Tabs */}
      {yearTabs.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-6 mb-14 text-xs italic">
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
              All ({events.length})
            </button>
          )}
        </div>
      )}

      {/* Editorial Vertical Timeline */}
      {loading ? (
        <p className="text-center text-xs italic text-muted">
          Loading timeline...
        </p>
      ) : filteredEvents.length === 0 ? (
        <p className="text-center text-sm italic text-muted">
          No milestones recorded for this year yet.
        </p>
      ) : (
        <div className="max-w-lg mx-auto">
          {filteredEvents.map((event, idx) => {
            const isLast = idx === filteredEvents.length - 1;
            const sublineParts = [
              formatMonthYear(event.date || event.createdAt),
              event.description,
            ].filter(Boolean);

            return (
              <div
                key={event._id || idx}
                className="flex items-stretch gap-5 group"
              >
                {/* Left Vertical Line & Hollow Sepia Node */}
                <div className="relative flex flex-col items-center w-4 shrink-0">
                  <span className="w-2.5 h-2.5 rounded-full mt-1.5 bg-[#fbfaf8] border border-sepia/80 group-hover:bg-sepia transition-colors z-10" />
                  {!isLast && (
                    <span className="w-[1px] flex-1 bg-stone-300/80" />
                  )}
                </div>

                {/* Right Event Content */}
                <div className="pb-8 flex-1">
                  <h2 className="text-lg sm:text-xl font-normal text-ink/90 leading-snug">
                    {event.link ? (
                      <a
                        href={event.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-sepia transition-colors"
                      >
                        {event.title}
                      </a>
                    ) : (
                      event.title
                    )}
                  </h2>

                  {sublineParts.length > 0 && (
                    <p className="text-xs italic text-muted mt-1 leading-relaxed">
                      {sublineParts.join(" · ")}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
