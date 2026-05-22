const API_BASE = "/api";

async function fetchJson(url, options = {}) {
  const res = await fetch(`${API_BASE}${url}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }
  return res.json();
}

export function getSubjects(level) {
  const params = level ? `?level=${encodeURIComponent(level)}` : "";
  return fetchJson(`/subjects${params}`);
}

export function getTopics(code, tier) {
  return fetchJson(`/subjects/${code}/topics?tier=${encodeURIComponent(tier || "ALL")}`);
}

export function getPapers(code, tier, style) {
  const params = new URLSearchParams();
  if (tier) params.set("tier", tier);
  if (style) params.set("style", style);
  return fetchJson(`/subjects/${code}/papers?${params}`);
}

export function getYears(code) {
  return fetchJson(`/subjects/${code}/years`);
}

export function searchQuestions(body) {
  return fetchJson("/search", { method: "POST", body: JSON.stringify(body) });
}

export function generateWorksheet(body) {
  return fetchJson("/generate", { method: "POST", body: JSON.stringify(body) });
}

export function getStats() {
  return fetchJson("/stats");
}
