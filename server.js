const express = require("express");
const helmet = require("helmet");
const Parser = require("rss-parser");
const path = require("path");

const app = express();
const parser = new Parser();

const PORT = process.env.PORT || 3000;

app.use(helmet({
  contentSecurityPolicy: false
}));

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (req, res) => {
  res.json({
    service: "PLANNED BETS",
    status: "online"
  });
});

app.get("/api/fixtures", async (req, res) => {
  const token = process.env.FOOTBALL_DATA_TOKEN;

  if (!token) {
    return res.status(503).json({
      error: "Football data token is not configured."
    });
  }

  try {
    const response = await fetch(
      "https://api.football-data.org/v4/matches",
      {
        headers: {
          "X-Auth-Token": token
        },
        signal: AbortSignal.timeout(15000)
      }
    );

    if (!response.ok) {
      throw new Error(`Football API returned ${response.status}`);
    }

    const data = await response.json();

    res.json({
      matches: (data.matches || []).map(match => ({
        id: match.id,
        date: match.utcDate,
        status: match.status,
        competition: match.competition?.name,
        homeTeam: match.homeTeam?.name,
        awayTeam: match.awayTeam?.name,
        homeCrest: match.homeTeam?.crest,
        awayCrest: match.awayTeam?.crest,
        score: match.score?.fullTime
      }))
    });
  } catch (error) {
    res.status(502).json({
      error: "Unable to load football fixtures."
    });
  }
});

app.get("/api/transfers", async (req, res) => {
  try {
    const feed = await parser.parseURL(
      "https://www.skysports.com/rss/12040"
    );

    res.json({
      articles: (feed.items || []).slice(0, 15).map(item => ({
        title: item.title,
        link: item.link,
        date: item.pubDate,
        summary: item.contentSnippet || ""
      }))
    });
  } catch (error) {
    res.status(502).json({
      error: "Transfer news is temporarily unavailable."
    });
  }
});

app.post("/api/slip/analyze", (req, res) => {
  const selections = req.body.selections;

  if (!Array.isArray(selections) || selections.length === 0) {
    return res.status(400).json({
      error: "Please provide at least one selection."
    });
  }

  const invalid = selections.some(selection =>
    !selection.market ||
    !Number.isFinite(Number(selection.odds)) ||
    Number(selection.odds) <= 1
  );

  if (invalid) {
    return res.status(400).json({
      error: "Each selection needs a market and valid decimal odds above 1."
    });
  }

  const combinedOdds = selections.reduce(
    (total, selection) => total * Number(selection.odds),
    1
  );

  res.json({
    selections: selections.length,
    combinedOdds: Number(combinedOdds.toFixed(2)),
    impliedProbability: Number(
      ((1 / combinedOdds) * 100).toFixed(2)
    ),
    disclaimer: "Estimates only. No guaranteed wins."
  });
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`PLANNED BETS running on port ${PORT}`);
});
