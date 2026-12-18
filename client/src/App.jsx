import { useEffect, useState } from "react";
import { Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Projects from "./pages/Projects";
import ProjectDetail from "./pages/ProjectDetail";
import Timeline from "./pages/Timeline";
import Writings from "./pages/Writings";
import WritingDetail from "./pages/WritingDetail";
import List100 from "./pages/List100";
import Admin from "./pages/Admin";
import { Analytics } from "@vercel/analytics/react";
import Resume from "./pages/Resume";
import Library from "./pages/Library";
import TangoVoiceCollection from "./components/TangoVoiceCollection";
import SnowEffect from "./components/SnowEffect";

const SNOW_STORAGE_KEY = "garden-snow-enabled";

function App() {
  const adminRoute = import.meta.env.VITE_ADMIN_ROUTE || "kallol-admin";
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [snowEnabled, setSnowEnabled] = useState(() => {
    try {
      const saved = window.localStorage.getItem(SNOW_STORAGE_KEY);
      if (saved !== null) return saved === "true";
      return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return true;
    }
  });

  const handleToggleSnow = () => {
    setSnowEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SNOW_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    // Open automatically if ?tango-voices=1 is present in the URL
    const params = new URLSearchParams(window.location.search);
    if (params.get("tango-voices") === "1") {
      setVoiceModalOpen(true);
    }

    // Listen for double-click on Tango's status pill from any page
    const handleOpenVoices = () => setVoiceModalOpen(true);
    window.addEventListener("open-tango-voices", handleOpenVoices);
    return () =>
      window.removeEventListener("open-tango-voices", handleOpenVoices);
  }, []);

  return (
    <>
      <SnowEffect enabled={snowEnabled} />

      <Routes>
        <Route
          path="/"
          element={
            <Layout
              snowEnabled={snowEnabled}
              onToggleSnow={handleToggleSnow}
            />
          }
        >
          <Route index element={<Home />} />
          <Route path="projects" element={<Projects />} />
          <Route path="projects/:slug" element={<ProjectDetail />} />
          <Route path="timeline" element={<Timeline />} />
          <Route path="writings" element={<Writings />} />
          <Route path="writings/:slug" element={<WritingDetail />} />
          <Route path="list100" element={<List100 />} />
          <Route path="resume" element={<Resume />} />
          <Route path={adminRoute} element={<Admin />} />
          <Route path="library" element={<Library />} />
        </Route>
      </Routes>

      <TangoVoiceCollection
        isOpen={voiceModalOpen}
        onClose={() => setVoiceModalOpen(false)}
      />
      <Analytics />
    </>
  );
}

export default App;
