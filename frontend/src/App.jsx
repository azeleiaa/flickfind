import { useCallback, useEffect, useState } from "react";
import Header from "./components/Header";
import Footer from "./components/Footer";
import ResultDetailModal from "./components/ResultDetailModal";
import SearchPage from "./pages/SearchPage";
import ComparePage from "./pages/ComparePage";
import EvaluationPage from "./pages/EvaluationPage";
import { TABS } from "./lib/constants";

const VALID_TABS = TABS.map((tab) => tab.id);

function getTabFromHash() {
  const hash = window.location.hash.replace(/^#\/?/, "").toLowerCase();
  return VALID_TABS.includes(hash) ? hash : "pencarian";
}

export default function App() {
  const [activeTab, setActiveTab] = useState(getTabFromHash);
  const [detail, setDetail] = useState(null); // { result, model, query }

  useEffect(() => {
    const syncFromHash = () => {
      setActiveTab(getTabFromHash());
      setDetail(null);
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    };
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  const handleTabChange = useCallback(
    (tabId) => {
      if (!VALID_TABS.includes(tabId)) return;
      setDetail(null);
      if (tabId === activeTab) {
        window.scrollTo({ top: 0, left: 0, behavior: "auto" });
        return;
      }
      if (window.location.hash.replace(/^#/, "") !== tabId) {
        window.location.hash = tabId;
      }
      setActiveTab(tabId);
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    },
    [activeTab]
  );

  const openDetail = useCallback((result, model, query) => {
    setDetail({ result, model, query });
  }, []);

  const closeDetail = useCallback(() => setDetail(null), []);

  return (
    <div className="min-h-screen flex flex-col">
      <Header activeTab={activeTab} onTabChange={handleTabChange} />

      {activeTab === "pencarian" ? <SearchPage onOpenResult={openDetail} /> : null}
      {activeTab === "bandingkan" ? <ComparePage onOpenResult={openDetail} /> : null}
      {activeTab === "evaluasi" ? <EvaluationPage /> : null}

      <Footer />

      <ResultDetailModal detail={detail} onClose={closeDetail} />
    </div>
  );
}
