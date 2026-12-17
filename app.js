const form = document.querySelector("#search-form");
const input = document.querySelector("#query");
const clearButton = document.querySelector("#clear-button");
const notice = document.querySelector("#notice");
const noticeMessage = document.querySelector("#notice-message");
const resultList = document.querySelector("#result-list");
const workspace = document.querySelector("#workspace");
const firstRun = document.querySelector("#first-run");
const emptyState = document.querySelector("#empty-state");
const pagination = document.querySelector("#pagination");
const pageSize = 10;

let demoDocuments = [];
let page = 1;
let hasMore = false;
let activeQuery = "";

function showNotice(message, tone = "info") {
  notice.dataset.tone = tone;
  noticeMessage.textContent = message;
  notice.hidden = false;
}

function hideNotice() {
  notice.hidden = true;
  noticeMessage.textContent = "";
}

function setDemoStatus(available, message) {
  const dot = document.querySelector("#api-dot");
  dot.classList.toggle("is-online", available);
  dot.classList.toggle("is-offline", !available);
  document.querySelector("#api-status").textContent = message;
}

function updateIndexCount(count) {
  const formattedCount = count.toLocaleString();
  document.querySelector("#index-count").textContent =
    `${formattedCount} sample ${count === 1 ? "page" : "pages"}`;
  document.querySelector("#side-count").textContent = formattedCount;
  firstRun.hidden = count !== 0;
}

function makeSkeletons() {
  resultList.replaceChildren();
  resultList.classList.add("is-loading");
  for (let index = 0; index < 3; index += 1) {
    const card = document.createElement("article");
    card.className = "result-card";
    for (const width of ["short", "medium", ""]) {
      const line = document.createElement("div");
      line.className = `skeleton ${width}`.trim();
      card.append(line);
    }
    resultList.append(card);
  }
}

function tokenizeQuery(query) {
  const tokens = query.match(/"[^"]*"|\S+/g) || [];
  const groups = [[]];
  for (const token of tokens) {
    if (token.toUpperCase() === "OR") {
      if (groups.at(-1).length) groups.push([]);
    } else if (token.toUpperCase() !== "AND") {
      groups.at(-1).push(token);
    }
  }
  return groups.filter((group) => group.length > 0);
}

function searchableValue(value) {
  return String(value || "").toLocaleLowerCase();
}

function termMatch(document, rawTerm) {
  let field = null;
  let term = rawTerm;
  const titleField = /^title:(.*)$/i.exec(rawTerm);
  if (titleField) {
    field = "title";
    term = titleField[1];
  }
  if (!term) return false;
  const phrase = term.startsWith('"') && term.endsWith('"');
  if (phrase) term = term.slice(1, -1);
  const needle = searchableValue(term).trim();
  if (!needle) return false;
  const fields = field
    ? [[field, searchableValue(document[field])]]
    : [
        ["title", searchableValue(document.title)],
        ["body", searchableValue(document.body)],
        ["category", searchableValue(document.category)],
      ];
  return fields.some(([, value]) => value.includes(needle));
}

function documentScore(document, queryGroups) {
  const title = searchableValue(document.title);
  const body = searchableValue(document.body);
  const category = searchableValue(document.category);
  let bestScore = 0;
  for (const group of queryGroups) {
    if (!group.every((term) => termMatch(document, term))) continue;
    let score = 0;
    for (const term of group) {
      const needle = searchableValue(term.replace(/^title:/i, "").replaceAll('"', ""));
      if (title.includes(needle)) score += 2.5;
      if (body.includes(needle)) score += 1;
      if (category.includes(needle)) score += 1.5;
    }
    bestScore = Math.max(bestScore, score);
  }
  return bestScore;
}

function matches(document, queryGroups) {
  return queryGroups.some((group) => group.every((term) => termMatch(document, term)));
}

function makeResult(item) {
  let target;
  try {
    target = new URL(item.url);
  } catch {
    console.error("Sample data contains an invalid document URL.");
    return null;
  }
  if (target.protocol !== "http:" && target.protocol !== "https:") {
    console.error("Sample data contains a non-web document URL.");
    return null;
  }

  const article = document.createElement("article");
  article.className = "result-card";

  const source = document.createElement("div");
  source.className = "result-source";
  const avatar = document.createElement("span");
  avatar.className = "source-avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = (target.hostname[0] || "?").toUpperCase();
  const sourceCopy = document.createElement("div");
  sourceCopy.className = "result-source-copy";
  const host = document.createElement("div");
  host.className = "result-host";
  host.textContent = target.hostname;
  const resultUrl = document.createElement("div");
  resultUrl.className = "result-url";
  resultUrl.textContent = target.pathname + target.search;
  sourceCopy.append(host, resultUrl);
  source.append(avatar, sourceCopy);

  const heading = document.createElement("h3");
  heading.className = "result-title";
  const link = document.createElement("a");
  link.href = target.href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = item.title;
  heading.append(link);

  const excerpt = document.createElement("p");
  excerpt.className = "result-excerpt";
  excerpt.textContent = item.body;

  article.append(source, heading, excerpt);
  if (item.category) {
    const category = document.createElement("span");
    category.className = "result-category";
    category.textContent = item.category;
    article.append(category);
  }
  return article;
}

function renderResults(results, total) {
  resultList.classList.remove("is-loading");
  resultList.replaceChildren();
  let renderedCount = 0;
  for (const item of results) {
    const result = makeResult(item);
    if (result) {
      resultList.append(result);
      renderedCount += 1;
    }
  }

  document.querySelector("#result-total").textContent =
    `${total.toLocaleString()} ${total === 1 ? "page" : "pages"}`;
  document.querySelector("#results-title").textContent = `Results for “${activeQuery}”`;
  emptyState.hidden = renderedCount !== 0;
  if (renderedCount === 0) {
    document.querySelector("#empty-title").textContent = "No matches in the sample index";
    document.querySelector("#empty-message").textContent =
      "Try a different phrase, use a title filter, or broaden your search.";
  }

  pagination.hidden = page <= 1 && !hasMore;
  document.querySelector("#previous-button").disabled = page <= 1;
  document.querySelector("#next-button").disabled = !hasMore;
  document.querySelector("#page-indicator").textContent = `Page ${page}`;
}

function updateAddress(query, requestedPage, push) {
  const params = new URLSearchParams({ q: query });
  if (requestedPage > 1) params.set("page", String(requestedPage));
  const address = `${location.pathname}?${params.toString()}`;
  if (push) history.pushState({ query, page: requestedPage }, "", address);
  else history.replaceState({ query, page: requestedPage }, "", address);
}

function search(query = input.value.trim(), requestedPage = 1, pushHistory = true) {
  const normalizedQuery = query.trim();
  if (!normalizedQuery) {
    showNotice("Enter a phrase or a few terms to search the sample index.", "warning");
    input.focus();
    return;
  }
  if (normalizedQuery.length > 512) {
    showNotice("Queries can be up to 512 characters.", "warning");
    input.focus();
    return;
  }

  input.value = normalizedQuery;
  clearButton.hidden = false;
  activeQuery = normalizedQuery;
  page = requestedPage;
  document.body.classList.add("has-query");
  workspace.hidden = false;
  emptyState.hidden = true;
  pagination.hidden = true;
  document.querySelector("#results-title").textContent = "Searching…";
  document.querySelector("#result-total").textContent = "";
  makeSkeletons();
  hideNotice();
  updateAddress(normalizedQuery, requestedPage, pushHistory);

  const queryGroups = tokenizeQuery(normalizedQuery);
  const ranked = demoDocuments
    .map((item) => ({ item, score: documentScore(item, queryGroups) }))
    .filter(({ item }) => matches(item, queryGroups))
    .sort((left, right) => right.score - left.score || left.item.title.localeCompare(right.item.title));
  const total = ranked.length;
  const start = (requestedPage - 1) * pageSize;
  const pageResults = ranked.slice(start, start + pageSize).map(({ item }) => item);
  hasMore = total > start + pageSize;
  renderResults(pageResults, total);
}

async function loadDemoIndex() {
  try {
    const response = await fetch("./data/demo-documents.json");
    if (!response.ok) throw new Error(`Could not load sample documents (${response.status}).`);
    const documents = await response.json();
    if (!Array.isArray(documents)) throw new Error("The sample document file must contain a JSON array.");
    demoDocuments = documents.filter(
      (item) =>
        item &&
        typeof item.title === "string" &&
        typeof item.url === "string" &&
        typeof item.body === "string" &&
        typeof item.category === "string",
    );
    updateIndexCount(demoDocuments.length);
    setDemoStatus(true, "Static preview · local sample data");

    const params = new URLSearchParams(location.search);
    const query = params.get("q");
    if (query) search(query, Number(params.get("page")) || 1, false);
  } catch (error) {
    setDemoStatus(false, "Sample index unavailable");
    showNotice(error.message || "Could not load the sample index.", "error");
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  search(input.value, 1);
});

input.addEventListener("input", () => {
  clearButton.hidden = input.value.length === 0;
});

clearButton.addEventListener("click", () => {
  input.value = "";
  clearButton.hidden = true;
  input.focus();
});

for (const button of document.querySelectorAll(".query-example")) {
  button.addEventListener("click", () => {
    input.value = button.dataset.query;
    search(input.value, 1);
  });
}

document.querySelector("#notice-close").addEventListener("click", hideNotice);
document.querySelector("#previous-button").addEventListener("click", () => {
  if (page > 1) search(activeQuery, page - 1);
});
document.querySelector("#next-button").addEventListener("click", () => {
  if (hasMore) search(activeQuery, page + 1);
});

document.addEventListener("keydown", (event) => {
  if (
    event.key === "/" &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)
  ) {
    event.preventDefault();
    input.focus();
  }
});

window.addEventListener("popstate", () => {
  const params = new URLSearchParams(location.search);
  const query = params.get("q");
  if (query) {
    search(query, Number(params.get("page")) || 1, false);
  } else {
    activeQuery = "";
    input.value = "";
    clearButton.hidden = true;
    document.body.classList.remove("has-query");
    workspace.hidden = true;
    hideNotice();
  }
});

loadDemoIndex();
