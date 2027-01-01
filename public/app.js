const $ = selector => document.querySelector(selector);

let selections = [];

async function loadFixtures() {
  const container = $("#fixturesList");
  container.innerHTML = '<div class="empty-state">Loading fixtures...</div>';

  try {
    const response = await fetch("/api/fixtures");
    const data = await response.json();

    if (!response.ok) throw new Error(data.error);

    const matches = data.matches || [];
    $("#fixtureCount").textContent = matches.length;

    if (!matches.length) {
      container.innerHTML = '<div class="empty-state">No fixtures available right now.</div>';
      return;
    }

    container.innerHTML = matches.map(match => {
      const date = match.date
        ? new Date(match.date).toLocaleString()
        : "Date unavailable";

      return `
        <article class="fixture-card">
          <span class="competition">${match.competition || "Football"}</span>
          <div class="fixture-teams">
            <span>${escapeHTML(match.homeTeam || "Home")}</span>
            <span>VS</span>
            <span>${escapeHTML(match.awayTeam || "Away")}</span>
          </div>
          <span class="fixture-date">${date}</span>
          <span class="fixture-date">${escapeHTML(match.status || "")}</span>
        </article>
      `;
    }).join("");
  } catch (error) {
    $("#fixtureCount").textContent = "--";
    container.innerHTML = `<div class="empty-state">${escapeHTML(error.message || "Could not load fixtures.")}</div>`;
  }
}

async function loadTransfers() {
  const container = $("#transfersList");
  container.innerHTML = '<div class="empty-state">Loading transfer news...</div>';

  try {
    const response = await fetch("/api/transfers");
    const data = await response.json();

    if (!response.ok) throw new Error(data.error);

    const articles = data.articles || [];

    if (!articles.length) {
      container.innerHTML = '<div class="empty-state">No transfer stories available.</div>';
      return;
    }

    container.innerHTML = articles.map(article => {
      const safeLink = safeURL(article.link);

      return `
        <article class="news-card">
          <h3>${escapeHTML(article.title || "Football news")}</h3>
          <p>${escapeHTML(article.summary || "")}</p>
          ${safeLink ? `<a href="${safeLink}" target="_blank" rel="noopener noreferrer">Read story →</a>` : ""}
        </article>
      `;
    }).join("");
  } catch (error) {
    container.innerHTML = `<div class="empty-state">${escapeHTML(error.message || "Transfer news unavailable.")}</div>`;
  }
}

async function checkHealth() {
  try {
    const response = await fetch("/api/health");
    const data = await response.json();

    $("#dataStatus").textContent =
      data.status === "online" ? "ONLINE" : "OFFLINE";
  } catch {
    $("#dataStatus").textContent = "OFFLINE";
  }
}

function addSelection() {
  selections.push({
    id: Date.now() + Math.random(),
    market: "",
    odds: ""
  });

  renderSelections();
}

function renderSelections() {
  const container = $("#selectionList");

  container.innerHTML = selections.map(selection => `
    <div class="selection-row" data-id="${selection.id}">
      <input
        type="text"
        class="market-input"
        placeholder="Match / market"
        value="${escapeHTML(selection.market)}"
      >
      <input
        type="number"
        class="odds-input"
        placeholder="Odds"
        min="1.01"
        step="0.01"
        value="${escapeHTML(selection.odds)}"
      >
      <button class="remove-selection" type="button" aria-label="Remove selection">×</button>
    </div>
  `).join("");

  container.querySelectorAll(".selection-row").forEach(row => {
    const id = Number(row.dataset.id);
    const selection = selections.find(item => item.id === id);

    row.querySelector(".market-input").addEventListener("input", event => {
      selection.market = event.target.value;
    });

    row.querySelector(".odds-input").addEventListener("input", event => {
      selection.odds = event.target.value;
    });

    row.querySelector(".remove-selection").addEventListener("click", () => {
      selections = selections.filter(item => item.id !== id);
      renderSelections();
    });
  });
}

async function analyzeSlip() {
  const result = $("#slipResult");

  if (!selections.length) {
    result.textContent = "Add at least one selection first.";
    return;
  }

  result.textContent = "Analysing your slip...";

  try {
    const response = await fetch("/api/slip/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ selections })
    });

    const data = await response.json();

    if (!response.ok) throw new Error(data.error);

    result.innerHTML = `
      <h3>Slip Assessment</h3>
      <p>Selections: <strong>${data.selections}</strong></p>
      <p>Combined odds: <strong>${data.combinedOdds.toFixed(2)}</strong></p>
      <p>Implied probability: <strong>${data.impliedProbability}%</strong></p>
      <small>${escapeHTML(data.disclaimer)}</small>
    `;
  } catch (error) {
    result.textContent = error.message || "Could not analyse slip.";
  }
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function safeURL(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol)
      ? escapeHTML(url.href)
      : "";
  } catch {
    return "";
  }
}

$("#addSelection").addEventListener("click", addSelection);
$("#analyzeSlip").addEventListener("click", analyzeSlip);
$("#refreshFixtures").addEventListener("click", loadFixtures);
$("#refreshTransfers").addEventListener("click", loadTransfers);

$("#menuToggle").addEventListener("click", () => {
  $("#navigation").classList.toggle("open");
});

$("#navigation").querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    $("#navigation").classList.remove("open");
  });
});

addSelection();
checkHealth();
loadFixtures();
loadTransfers();
