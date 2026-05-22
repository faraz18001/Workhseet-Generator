import { useState, useEffect, useCallback } from "react";
import FilterPanel from "./components/FilterPanel";
import PreviewPanel from "./components/PreviewPanel";
import { searchQuestions, getStats } from "./api";

export default function App() {
  const [questions, setQuestions] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [stats, setStats] = useState(null);
  const [lastParams, setLastParams] = useState(null);

  useEffect(() => {
    getStats()
      .then((s) => setStats(s))
      .catch(() => {});
  }, []);

  const handleSearch = useCallback(async (params) => {
    setLoading(true);
    setError("");
    setQuestions(null);
    setLastParams(params);
    try {
      const result = await searchQuestions({
        subject: params.subject,
        topics: params.topics,
        paper_types: params.paper_types,
        year_from: params.year_from,
        year_to: params.year_to,
      });
      if (result.questions && result.questions.length > 0) {
        setQuestions(result.questions);
      } else {
        setError("No questions found. Try broadening your filters.");
        setQuestions([]);
      }
    } catch (err) {
      setError(err.message || "Search failed");
      setQuestions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleReset = () => {
    setQuestions(null);
    setError("");
  };

  return (
    <div className="app">
      <header className="app-header">
        <div className="container app-header__inner">
          <div>
            <h1 className="app-header__title">Worksheet Generator</h1>
            <p className="app-header__sub">
              Cambridge past-paper worksheet builder
            </p>
          </div>
          {stats && (
            <div className="app-header__stats">
              <span className="tag">{stats.n_questions} questions</span>
              <span className="tag">{stats.n_keys} index keys</span>
              <span className="tag">{stats.n_subjects} subjects</span>
            </div>
          )}
        </div>
      </header>

      <main className="app-main container">
        <aside className="app-sidebar">
          <FilterPanel onSearch={handleSearch} loading={loading} />
        </aside>
        <section className="app-content">
          {error && (
            <div className="app-error">
              <p>{error}</p>
              {lastParams && (
                <button className="btn btn--sm btn--outline" onClick={handleReset}>
                  Reset
                </button>
              )}
            </div>
          )}
          <PreviewPanel
            questions={questions}
            stats={stats}
            onReset={handleReset}
          />
        </section>
      </main>

      <footer className="app-footer">
        <div className="container app-footer__inner">
          <p>Worksheet Generator &copy; {new Date().getFullYear()}</p>
          <p className="app-footer__tech">
            FastAPI &middot; React &middot; PyMuPDF
          </p>
        </div>
      </footer>
    </div>
  );
}
