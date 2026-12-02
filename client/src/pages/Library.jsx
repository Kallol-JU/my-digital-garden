import { useEffect, useState } from "react";
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const StarRating = ({ rating }) => {
  if (!rating || rating <= 0) return null;
  return (
    <div className="flex items-center gap-0.5 text-xs text-neutral-600 mt-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <span key={star}>{star <= rating ? "★" : "☆"}</span>
      ))}
    </div>
  );
};

const BookCard = ({ book }) => {
  const renderStatus = () => {
    if (book.status === "reading") {
      return (
        <span className="flex items-center gap-1.5 text-xs italic text-neutral-500">
          <span className="inline-block w-2.5 h-2.5 rounded-full border border-neutral-500 bg-gradient-to-r from-neutral-600 from-50% to-transparent to-50%" />
          Reading
        </span>
      );
    }
    if (book.status === "read") {
      return (
        <span className="flex items-center gap-1 text-xs italic text-neutral-500">
          <span>✓</span> Read
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1 text-xs italic text-neutral-500">
        <span>-</span> {book.subStatus || "Gave up"}
      </span>
    );
  };

  return (
    <a
      href={book.goodreadsUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex flex-col text-left focus:outline-none"
    >
      {/* Book Cover + Shelf Line */}
      <div className="pb-2 border-b border-neutral-200">
        <div className="w-full aspect-[2/3] overflow-visible">
          <img
            src={book.coverUrl}
            alt={book.title}
            loading="lazy"
            className="w-full h-full object-cover rounded-[2px] shadow-md transition-all duration-300 ease-out origin-bottom-left group-hover:-translate-y-1.5 group-hover:translate-x-1 group-hover:rotate-2 group-hover:shadow-lg"
          />
        </div>
      </div>

      {/* Metadata below shelf */}
      <div className="pt-2.5 flex flex-col">
        {renderStatus()}
        <h3 className="mt-1 text-sm font-medium text-neutral-800 leading-snug transition-colors duration-200 group-hover:text-amber-700">
          {book.title}
        </h3>
        <p className="text-xs italic text-neutral-500 mt-0.5">{book.author}</p>
        <StarRating rating={book.rating} />
      </div>
    </a>
  );
};

const ShelfSection = ({ title, books }) => {
  if (books.length === 0) return null;

  return (
    <section className="mt-12">
      <div className="w-8 border-t border-neutral-300 mb-3" />
      <h2 className="text-xl font-serif text-neutral-700 mb-6">
        {title}{" "}
        <span className="text-xs font-sans text-neutral-400">
          ({books.length})
        </span>
      </h2>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-10">
        {books.map((book) => (
          <BookCard key={book._id} book={book} />
        ))}
      </div>
    </section>
  );
};

export default function Library() {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBooks = async () => {
      try {
        const res = await axios.get(`${API_URL}/books`);
        setBooks(res.data);
      } catch (err) {
        console.error("Failed to fetch library:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchBooks();
  }, []);

  const currentlyReading = books.filter((b) => b.status === "reading");
  const readBooks = books.filter((b) => b.status === "read");
  const shelvedBooks = books.filter((b) => b.status === "shelved");

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      {/* Header */}
      <header className="text-center mb-10">
        <h1 className="text-3xl font-serif text-neutral-900">
          Library{" "}
          <span className="text-xs font-sans text-neutral-400">
            ({books.length})
          </span>
        </h1>
        <p className="text-xs italic text-neutral-500 mt-2">
          Books I&apos;m reading and have read lately. {readBooks.length}{" "}
          finished so far.
        </p>
        <div className="w-10 border-t border-neutral-300 mx-auto mt-6" />
      </header>

      {loading ? (
        <p className="text-center text-sm text-neutral-400">Loading shelf...</p>
      ) : (
        <>
          <ShelfSection title="Currently reading" books={currentlyReading} />
          <ShelfSection title="Read" books={readBooks} />
          <ShelfSection title="Shelved" books={shelvedBooks} />
        </>
      )}
    </div>
  );
}
