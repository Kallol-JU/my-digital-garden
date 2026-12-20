// client/src/utils/apiCache.js
import axios from "axios";

const CACHE_PREFIX = "garden_cache_";
const DEFAULT_TTL_MS = 10 * 60 * 1000; // 10 minutes

export function getCached(key) {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const { data, timestamp } = JSON.parse(raw);
    return { data, isFresh: Date.now() - timestamp < DEFAULT_TTL_MS };
  } catch {
    return null;
  }
}

export function setCached(key, data) {
  try {
    localStorage.setItem(
      CACHE_PREFIX + key,
      JSON.stringify({ data, timestamp: Date.now() }),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchWithCache(key, url, { ttl = DEFAULT_TTL_MS } = {}) {
  const cached = getCached(key);
  if (cached && cached.isFresh) {
    return cached.data;
  }

  try {
    const res = await axios.get(url);
    setCached(key, res.data);
    return res.data;
  } catch (err) {
    const status = err?.response?.status;
    // Retry once after a short delay if Render is rate-limiting or waking up
    if (status === 429 || status === 503) {
      await new Promise((r) => setTimeout(r, 1500));
      try {
        const retryRes = await axios.get(url);
        setCached(key, retryRes.data);
        return retryRes.data;
      } catch {
        // Fall through to stale cache if available
      }
    }
    if (cached?.data) return cached.data;
    throw err;
  }
}
