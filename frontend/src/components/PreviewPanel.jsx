import { useState } from "react";
import { generateWorksheet } from "../api";

export default function PreviewPanel({ questions, stats, onReset }) {
  const [selected, setSelected] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState("");
  const [error, setError] = useState("");
  const [targetMarks, setTargetMarks] = useState(30);

  if (!questions || questions.length === 0) {
    return (
      <div className="preview-panel preview-panel--empty">
        <div className="preview-panel__placeholder">
          <h2>Worksheet Generator</h2>
          <p>
            Configure your filters on the left, then search for questions
            to build a custom Cambridge past-paper worksheet.
          </p>
          <div className="tag" style={{ marginTop: "16px" }}>
            {stats ? `${stats.n_questions} questions indexed` : "Loading..."}
          </div>
        </div>
      </div>
    );
  }

  const toggleQuestion = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
    setDownloadUrl("");
    setError("");
  };

  const selectAll = () => {
    setSelected(questions.map((q) => q.id));
    setDownloadUrl("");
    setError("");
  };

  const clearSelection = () => {
    setSelected([]);
    setDownloadUrl("");
    setError("");
  };

  const greedySelect = () => {
    const shuffled = [...questions].sort(() => Math.random() - 0.5);
    const picked = [];
    let total = 0;
    for (const q of shuffled) {
      if (total + q.marks <= targetMarks) {
        picked.push(q.id);
        total += q.marks;
      }
      if (total >= targetMarks) break;
    }
    setSelected(picked);
    setDownloadUrl("");
    setError("");
  };

  const handleGenerate = async () => {
    if (selected.length === 0) return;
    setGenerating(true);
    setError("");
    setDownloadUrl("");
    try {
      const result = await generateWorksheet({
        question_ids: selected,
        title: `Worksheet_${new Date().toISOString().slice(0, 10)}`,
      });
      setDownloadUrl(`/api/download/${result.filename}`);
    } catch (err) {
      setError(err.message || "Generation failed");
    } finally {
      setGenerating(false);
    }
  };

  const selectedMarks = selected.reduce(
    (sum, id) => sum + (questions.find((q) => q.id === id)?.marks || 0),
    0
  );

  return (
    <div className="preview-panel">
      {downloadUrl ? (
        <div className="pdf-preview" style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          <div className="preview-panel__header">
            <h2 className="preview-panel__title">
              Worksheet Preview
            </h2>
            <div className="preview-panel__actions">
              <button
                className="btn btn--sm btn--outline"
                onClick={() => setDownloadUrl("")}
              >
                &larr; Edit Questions
              </button>
              <a href={downloadUrl} className="btn btn--sm" download>
                Save PDF
              </a>
            </div>
          </div>
          <div
            className="pdf-preview__container"
            style={{
              border: "var(--border-thick)",
              height: "72vh",
              background: "var(--color-paper-2)",
              overflow: "hidden",
            }}
          >
            <iframe
              src={downloadUrl}
              title="Worksheet PDF Preview"
              width="100%"
              height="100%"
              style={{ border: "none" }}
            />
          </div>
        </div>
      ) : (
        <>
          <div className="preview-panel__header">
            <h2 className="preview-panel__title">
              Questions
              <span className="tag" style={{ marginLeft: "8px", fontSize: "10px" }}>
                {questions.length} found
              </span>
            </h2>
            <div className="preview-panel__actions">
              <button className="btn btn--sm btn--outline" onClick={selectAll}>
                Select All
              </button>
              <button className="btn btn--sm btn--outline" onClick={clearSelection}>
                Clear
              </button>
              <div className="filter-row" style={{ gap: "4px", alignItems: "center" }}>
                <input
                  type="number"
                  value={targetMarks}
                  onChange={(e) => setTargetMarks(Number(e.target.value))}
                  min={1}
                  max={200}
                  style={{ width: "70px", minHeight: "36px", fontSize: "12px" }}
                />
                <button className="btn btn--sm btn--outline" onClick={greedySelect}>
                  Auto-fill
                </button>
              </div>
            </div>
          </div>

          <div className="preview-panel__summary">
            <span className="tag">
              {selected.length} selected &middot; {selectedMarks} marks
            </span>
            {targetMarks > 0 && selectedMarks > 0 && (
              <span className="tag" style={{ marginLeft: "8px" }}>
                {selectedMarks >= targetMarks ? "TARGET HIT" : `${targetMarks - selectedMarks} more needed`}
              </span>
            )}
          </div>

          <div className="preview-panel__list">
            {questions.map((q) => (
              <label
                key={q.id}
                className={`question-card${selected.includes(q.id) ? " is-selected" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={selected.includes(q.id)}
                  onChange={() => toggleQuestion(q.id)}
                  className="question-card__checkbox"
                />
                <div className="question-card__body">
                  <div className="question-card__meta">
                    <span className="question-card__id">{q.id}</span>
                    <span className="tag">Y {q.year}</span>
                    <span className="tag">{q.marks} marks</span>
                    {q.topic && Array.isArray(q.topic) && q.topic.length > 0 && (
                      <span className="tag">{q.topic[0]}</span>
                    )}
                  </div>
                  <p className="question-card__text">
                    {q.text ? q.text.slice(0, 300) : "(no text)"}
                    {q.text && q.text.length > 300 ? "..." : ""}
                  </p>
                </div>
              </label>
            ))}
          </div>

          <div className="preview-panel__footer">
            {error && <p className="preview-panel__error">{error}</p>}
            <button
              className="btn"
              onClick={handleGenerate}
              disabled={selected.length === 0 || generating}
              data-state={generating ? "loading" : ""}
            >
              {generating ? "GENERATING PDF..." : `GENERATE & PREVIEW PDF (${selectedMarks} marks)`}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
