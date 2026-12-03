import { useState, useEffect, useMemo } from "react";
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8080/api";

const isItemDone = (item) =>
  Boolean(
    item.completed ||
    item.isCompleted ||
    item.done ||
    item.status === "completed" ||
    item.status === "done",
  );

export default function List100() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchList = async () => {
      try {
        const res = await axios.get(`${API_URL}/list100`);
        const raw = Array.isArray(res.data) ? res.data : res.data?.items || [];
        setItems(raw);
      } catch (err) {
        console.error("Failed to load List 100:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchList();
  }, []);

  const { doneCount, totalCount, percentage } = useMemo(() => {
    const total = items.length;
    const done = items.filter(isItemDone).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { doneCount: done, totalCount: total, percentage: pct };
  }, [items]);

  return (
    <div className="pb-12">
      {/* Centered Editorial Header */}
      <header className="text-center mb-10">
        <h1 className="text-3xl sm:text-4xl font-normal tracking-tight text-[#1c1917]">
          List 100{" "}
          {totalCount > 0 && (
            <span className="text-xs italic font-serif text-[#8c6d46]/80">
              ({doneCount}/{totalCount})
            </span>
          )}
        </h1>

        <p className="text-xs sm:text-sm italic text-[#6b665f] mt-3 max-w-md mx-auto leading-relaxed">
          Created on September 13, 2025. I have intentionally decided to never
          add or remove any items from this list. It captures a moment in time
          when I was a 3rd-year student and thought I wanted all of the
          following things to happen before I turn 100.
        </p>

        <div className="w-10 border-t border-[#8c6d46]/40 mx-auto mt-6" />
      </header>

      {/* Full-Width Progress Bar */}
      {!loading && totalCount > 0 && (
        <div className="mb-12">
          <div className="flex items-baseline justify-between text-xs mb-2">
            <span className="font-medium text-[#1c1917]">
              {doneCount} of {totalCount} done
            </span>
            <span className="italic text-[#6b665f]">{percentage}%</span>
          </div>

          <div className="w-full h-1.5 bg-stone-200/90 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1c1917] rounded-full transition-all duration-500 ease-out"
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>
      )}

      {/* Two-Column Goal Grid */}
      {loading ? (
        <p className="text-center text-xs italic text-[#6b665f]">
          Loading List 100...
        </p>
      ) : items.length === 0 ? (
        <p className="text-center text-sm italic text-[#6b665f]">
          No items added to List 100 yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-10">
          {items.map((item, idx) => {
            const isDone = isItemDone(item);
            const label = item.title || item.text || item.goal;

            return (
              <div
                key={item._id || idx}
                className="flex items-baseline gap-3 py-3 border-b border-dashed border-stone-200/90 text-sm"
              >
                {isDone ? (
                  <span className="text-xs text-[#8c6d46] shrink-0 select-none">
                    ✓
                  </span>
                ) : (
                  <span className="text-[10px] text-[#8c6d46]/70 shrink-0 select-none">
                    ○
                  </span>
                )}

                <span
                  className={
                    isDone
                      ? "line-through decoration-stone-300 text-[#6b665f]"
                      : "text-[#1c1917]/90"
                  }
                >
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
