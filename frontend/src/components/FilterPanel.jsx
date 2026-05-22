import { useState, useEffect, useCallback } from "react";
import { getSubjects, getTopics, getPapers, getYears } from "../api";

export default function FilterPanel({ onSearch, loading }) {
  const [level, setLevel] = useState("");
  const [subjects, setSubjects] = useState([]);
  const [subject, setSubject] = useState("");
  const [tier, setTier] = useState("AS");
  const [style, setStyle] = useState("Theory");
  const [topics, setTopics] = useState([]);
  const [selectedTopics, setSelectedTopics] = useState([]);
  const [years, setYears] = useState([]);
  const [yearFrom, setYearFrom] = useState("");
  const [yearTo, setYearTo] = useState("");
  const [target, setTarget] = useState(30);
  const [papers, setPapers] = useState([]);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [loadingTopics, setLoadingTopics] = useState(false);

  const isALevel = level === "A-Level";

  useEffect(() => {
    if (!level) { setSubjects([]); setSubject(""); return; }
    setLoadingSubjects(true);
    getSubjects(level)
      .then((d) => setSubjects(d.subjects || []))
      .catch(() => {})
      .finally(() => setLoadingSubjects(false));
    setSubject("");
    setTopics([]);
    setSelectedTopics([]);
    setPapers([]);
    setYears([]);
  }, [level]);

  useEffect(() => {
    if (!subject) { setTopics([]); setSelectedTopics([]); setPapers([]); setYears([]); return; }
    setLoadingTopics(true);
    Promise.all([
      getTopics(subject, isALevel ? tier : "ALL"),
      getPapers(subject, isALevel ? tier : "ALL", style),
      getYears(subject),
    ])
      .then(([t, p, y]) => {
        setTopics(t.topics || []);
        setPapers(p.papers || []);
        setYears(y.years || []);
        setSelectedTopics([]);
        if (y.years && y.years.length) {
          setYearFrom(y.years[0]);
          setYearTo(y.years[y.years.length - 1]);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingTopics(false));
  }, [subject, tier, style, isALevel]);

  const toggleTopic = useCallback((topic) => {
    setSelectedTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  }, []);

  const handleSearch = () => {
    if (!subject || selectedTopics.length === 0) return;
    onSearch({
      subject,
      topics: selectedTopics,
      paper_types: papers,
      year_from: Number(yearFrom) || 2000,
      year_to: Number(yearTo) || 2030,
      target_marks: Number(target) || 30,
    });
  };

  return (
    <div className="filter-panel">
      <div className="filter-panel__header">
        <h2 className="filter-panel__title">Controls</h2>
        <span className="tag">{loading ? "RUNNING" : "READY"}</span>
      </div>

      {/* Level */}
      <div className="filter-group">
        <label htmlFor="level">Level</label>
        <select id="level" value={level} onChange={(e) => setLevel(e.target.value)}>
          <option value="">Select level</option>
          <option value="A-Level">A-Level</option>
          <option value="O-Level">O-Level</option>
        </select>
      </div>

      {/* Subject */}
      <div className="filter-group">
        <label htmlFor="subject">Subject</label>
        <select
          id="subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          disabled={!level || loadingSubjects}
        >
          <option value="">
            {loadingSubjects ? "Loading..." : !level ? "Select level first" : "Select subject"}
          </option>
          {subjects.map((s) => (
            <option key={s.code} value={s.code}>
              {s.name} ({s.code})
            </option>
          ))}
        </select>
      </div>

      {/* Tier (A-Level only) */}
      {isALevel && (
        <div className="filter-group">
          <label htmlFor="tier">Tier</label>
          <select id="tier" value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="AS">AS — First year (p1, p2, p3)</option>
            <option value="A2">A2 — Second year (p4, p5)</option>
          </select>
        </div>
      )}

      {/* Paper Style */}
      <div className="filter-group">
        <label htmlFor="style">Paper Style</label>
        <select id="style" value={style} onChange={(e) => setStyle(e.target.value)}>
          <option value="Theory">Theory — Structured questions</option>
          <option value="MCQ">MCQ — Multiple choice</option>
        </select>
      </div>

      {/* Topics */}
      <div className="filter-group">
        <label>
          Topics
          {selectedTopics.length > 0 && (
            <span className="tag" style={{ marginLeft: "8px", fontSize: "10px" }}>
              {selectedTopics.length}
            </span>
          )}
        </label>
        {loadingTopics ? (
          <p className="filter-panel__loading">Loading topics...</p>
        ) : topics.length > 0 ? (
          <div className="checkbox-grid">
            {topics.map((topic) => (
              <label
                key={topic}
                className={`checkbox-label${selectedTopics.includes(topic) ? " is-checked" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={selectedTopics.includes(topic)}
                  onChange={() => toggleTopic(topic)}
                />
                {topic}
              </label>
            ))}
          </div>
        ) : subject ? (
          <p className="filter-panel__loading">No topics available</p>
        ) : (
          <p className="filter-panel__loading">Select a subject first</p>
        )}
      </div>

      {/* Year Range */}
      <div className="filter-group">
        <label>Year Range</label>
        <div className="filter-row">
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: "10px", marginBottom: "2px" }}>From</label>
            <input
              type="number"
              value={yearFrom}
              onChange={(e) => setYearFrom(e.target.value)}
              min={2000}
              max={2030}
              placeholder="From"
            />
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: "10px", marginBottom: "2px" }}>To</label>
            <input
              type="number"
              value={yearTo}
              onChange={(e) => setYearTo(e.target.value)}
              min={2000}
              max={2030}
              placeholder="To"
            />
          </div>
        </div>
      </div>

      {/* Target Marks */}
      <div className="filter-group">
        <label htmlFor="target">Target Marks</label>
        <input
          id="target"
          type="number"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          min={1}
          max={200}
        />
      </div>

      {/* Action */}
      <button
        className="btn"
        onClick={handleSearch}
        disabled={!subject || selectedTopics.length === 0 || loading}
        data-state={loading ? "loading" : ""}
      >
        {loading ? "SEARCHING..." : "SEARCH & GENERATE"}
      </button>
    </div>
  );
}
