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

function App() {
  const adminRoute = import.meta.env.VITE_ADMIN_ROUTE || "kallol-admin";
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);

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
      <Routes>
        <Route path="/" element={<Layout />}>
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
