import { useState, useEffect, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import axios from "axios";
import ReactMarkdown from "react-markdown";
import BlogAudioPlayer from "../components/BlogAudioPlayer";

const RAW_API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8080")
  .replace(/\/api\/?$/, "")
  .replace(/\/$/, "");
const API_URL = `${RAW_API}/api`;

const formatFullDate = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
};

const estimateReadTime = (text = "") => {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
};

const getLikeCount = (likesData) => {
  if (Array.isArray(likesData)) return likesData.length;
  if (typeof likesData === "number") return likesData;
  return 0;
};

export default function WritingDetail() {
  const { slug } = useParams();
  const [post, setPost] = useState(null);
  const [allWritings, setAllWritings] = useState([]);
  const [likes, setLikes] = useState(0);
  const [hasLiked, setHasLiked] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    window.scrollTo(0, 0);

    const fetchPostAndList = async () => {
      setLoading(true);
      try {
        const [postRes, listRes] = await Promise.all([
          axios.get(`${API_URL}/writings/${slug}`),
          axios.get(`${API_URL}/writings`),
        ]);

        setPost(postRes.data);
        setLikes(getLikeCount(postRes.data.likes));

        const visitorId = localStorage.getItem("garden_visitor_id");
        if (Array.isArray(postRes.data.likes) && visitorId) {
          setHasLiked(postRes.data.likes.includes(visitorId));
        } else {
          setHasLiked(Boolean(localStorage.getItem(`liked_post_${slug}`)));
        }

        const sorted = [...(listRes.data || [])].sort(
          (a, b) =>
            new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt),
        );
        setAllWritings(sorted);
      } catch (err) {
        console.error("Failed to fetch writing:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchPostAndList();
  }, [slug]);

  const handleLike = async () => {
    const prevLiked = hasLiked;
    const prevLikes = likes;

    // Optimistic toggle
    setHasLiked(!prevLiked);
    setLikes(prevLiked ? Math.max(0, prevLikes - 1) : prevLikes + 1);

    try {
      let userId = localStorage.getItem("garden_visitor_id");
      if (!userId) {
        userId =
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        localStorage.setItem("garden_visitor_id", userId);
      }

      const res = await axios.put(`${API_URL}/writings/${slug}/like`, {
        userId,
      });

      if (res.data?.likesCount !== undefined) {
        setLikes(res.data.likesCount);
      }
      if (res.data?.hasLiked !== undefined) {
        setHasLiked(res.data.hasLiked);
        if (res.data.hasLiked) {
          localStorage.setItem(`liked_post_${slug}`, "true");
        } else {
          localStorage.removeItem(`liked_post_${slug}`);
        }
      }
    } catch (err) {
      console.error("Failed to like post:", err);
      setHasLiked(prevLiked);
      setLikes(prevLikes);
    }
  };

  // Determine Previous / Next posts and Related posts
  const { prevPost, nextPost, relatedPosts } = useMemo(() => {
    const idx = allWritings.findIndex((w) => w.slug === slug);
    const prev =
      idx >= 0 && idx < allWritings.length - 1 ? allWritings[idx + 1] : null;
    const next = idx > 0 ? allWritings[idx - 1] : null;
    const related = allWritings.filter((w) => w.slug !== slug).slice(0, 3);
    return { prevPost: prev, nextPost: next, relatedPosts: related };
  }, [allWritings, slug]);

  if (loading) {
    return (
      <p className="text-center text-xs italic text-muted py-16">
        Loading essay...
      </p>
    );
  }

  if (!post) {
    return (
      <div className="text-center py-16">
        <p className="text-sm italic text-muted mb-4">Writing not found.</p>
        <Link to="/writings" className="text-xs italic text-sepia underline">
          ← Back to writings
        </Link>
      </div>
    );
  }

  const readMins = estimateReadTime(post.content);

  return (
    <article className="pb-12">
      {/* Centered Article Header */}
      <header className="text-center mb-12">
        <h1 className="text-3xl sm:text-4xl font-normal tracking-tight text-ink leading-tight">
          {post.title}
        </h1>

        {post.description && (
          <p className="text-sm sm:text-base italic text-muted mt-3 max-w-lg mx-auto">
            {post.description}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs italic text-muted">
          <span className="whitespace-nowrap">
            {formatFullDate(post.date || post.createdAt)}
          </span>
          <span>·</span>
          <span className="whitespace-nowrap">{readMins} min read</span>
          <span>·</span>
          <button
            onClick={handleLike}
            title={hasLiked ? "Unlike" : "Appreciate this post"}
            className={`inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
              hasLiked ? "text-sepia" : "text-sepia/75 hover:text-sepia"
            }`}
          >
            <span>♥</span>
            <span>{likes}</span>
          </button>

          {/* Desktop Speaker Pill (inline with metadata row) */}
          <span className="hidden sm:inline">·</span>
          <BlogAudioPlayer
            variant="desktop"
            title={post.title}
            subtitle={post.description}
            content={post.content}
          />
        </div>

        {/* Mobile Tactile Audio Bar (below metadata row, zero-hover) */}
        <BlogAudioPlayer
          variant="mobile"
          title={post.title}
          subtitle={post.description}
          content={post.content}
        />

        <div className="w-10 border-t border-sepia/40 mx-auto mt-7" />
      </header>

      {/* Editorial Markdown Body */}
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
          {post.content}
        </ReactMarkdown>
      </div>

      {/* Related Writings Section */}
      {relatedPosts.length > 0 && (
        <section className="mt-16">
          <div className="w-8 border-t border-sepia/40 mb-3" />
          <h2 className="text-xl italic font-normal text-sepia mb-4">
            Related writings
          </h2>
          <ul className="space-y-2.5 text-sm">
            {relatedPosts.map((item) => (
              <li key={item.slug} className="flex items-center gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-sepia/70 shrink-0" />
                <Link
                  to={`/writings/${item.slug}`}
                  className="underline decoration-stone-300 underline-offset-4 text-ink hover:text-sepia hover:decoration-sepia transition-colors"
                >
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Previous / Next & All Writings Footer Navigation */}
      <div className="mt-16 pt-8">
        <div className="w-10 border-t border-sepia/40 mx-auto mb-10" />

        <div className="flex items-start justify-between gap-6">
          <div>
            {prevPost && (
              <Link to={`/writings/${prevPost.slug}`} className="group block">
                <span className="text-xs italic text-sepia block mb-1">
                  ← Previous
                </span>
                <span className="text-base sm:text-lg text-ink group-hover:text-sepia transition-colors">
                  {prevPost.title}
                </span>
              </Link>
            )}
          </div>

          <div className="text-right">
            {nextPost && (
              <Link to={`/writings/${nextPost.slug}`} className="group block">
                <span className="text-xs italic text-sepia block mb-1">
                  Next →
                </span>
                <span className="text-base sm:text-lg text-ink group-hover:text-sepia transition-colors">
                  {nextPost.title}
                </span>
              </Link>
            )}
          </div>
        </div>

        <div className="text-center mt-10">
          <Link
            to="/writings"
            className="text-xs italic text-sepia hover:text-ink transition-colors"
          >
            All writings
          </Link>
        </div>
      </div>
    </article>
  );
}
