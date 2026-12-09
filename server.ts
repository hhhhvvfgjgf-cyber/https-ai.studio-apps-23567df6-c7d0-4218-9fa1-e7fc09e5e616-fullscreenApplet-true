import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: "64kb" }));

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

function createDecisionsClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

const DISCIPLINE_CRITERIA = [
  "Reckless: eliminated early with low damage and poor zone or healing management.",
  "Developing: landed some hits or survived briefly, but lacked accuracy or heal discipline.",
  "Solid Fighter: consistent damage, sensible healing, and competitive mid-match survival.",
  "Tactical Veteran: high damage efficiency, sharp accuracy, and strong late-zone control.",
  "Elite Sher-e-Patna: dominant kills, crisp accuracy or match victory, and exemplary survival.",
];

app.post("/api/match-evaluate", async (req, res) => {
  try {
    const body = req.body;
    if (!body || typeof body !== "object") {
      res.status(400).json({ error: "Invalid match telemetry payload." });
      return;
    }

    const telemetry = {
      placement: Number(body.placement ?? 20),
      totalSurvivors: Number(body.totalSurvivors ?? 20),
      wonMatch: Boolean(body.wonMatch),
      kills: Number(body.kills ?? 0),
      headshots: Number(body.headshots ?? 0),
      damageDealt: Math.round(Number(body.damageDealt ?? 0)),
      shotsFired: Number(body.shotsFired ?? 0),
      shotsHit: Number(body.shotsHit ?? 0),
      accuracyPercent:
        Number(body.shotsFired) > 0
          ? Math.round((Number(body.shotsHit ?? 0) / Number(body.shotsFired)) * 100)
          : 0,
      healsUsed: Number(body.healsUsed ?? 0),
      boostsUsed: Number(body.boostsUsed ?? 0),
      distanceMovedMeters: Math.round(Number(body.distanceMovedMeters ?? 0)),
      survivalSeconds: Math.round(Number(body.survivalSeconds ?? 0)),
      zoneDamageTaken: Math.round(Number(body.zoneDamageTaken ?? 0)),
      dropSector: String(body.dropSector ?? "maidan").slice(0, 32),
      weaponsUsed: Array.isArray(body.weaponsUsed)
        ? body.weaponsUsed.slice(0, 6).map((w: unknown) => String(w).slice(0, 32))
        : [],
    };

    const decisionsAi = createDecisionsClient();

    const result = await decisionsAi.decisions.create({
      model: "gemini-decision-1",
      input: [{ type: "text", text: JSON.stringify(telemetry) }],
      questions: {
        playstyle_archetype: {
          type: "choice",
          instructions:
            "Classify the player's combat playstyle in this Battle Royale match based on kills, damageDealt, accuracyPercent, distanceMovedMeters, and survivalSeconds.",
          criteria: {
            rusher_baahubali:
              "High kills and damage with aggressive close-range push and rapid movement.",
            sniper_shikari:
              "Strong accuracyPercent and headshots with disciplined shots and deliberate positioning.",
            tactical_scavenger:
              "Balanced damage, proactive healsUsed/boostsUsed, and adaptive zone survival.",
            zone_survivor:
              "Extended survivalSeconds and late placement with cautious early engagement.",
          },
        },
        combat_discipline: {
          type: "score",
          instructions:
            "Rate the player's tactical combat discipline, survival efficiency, and accuracy in this Patna Battle Royale match.",
          criteria: DISCIPLINE_CRITERIA,
        },
        mvp_commendation: {
          type: "noul",
          instructions:
            "Does this match performance merit the Sher-e-Patna Elite Commendation?",
          criteria: {
            true_description:
              "Achieved #1 victory (wonMatch true) OR scored at least 5 kills with solid damageDealt and accuracy.",
            false_description:
              "Eliminated early, low kill impact, or heavy zoneDamageTaken without victory.",
          },
        },
        tactical_focus: {
          type: "choice",
          instructions:
            "Identify the single highest-impact tactical adjustment this player should prioritize in their next Patna drop.",
          criteria: {
            aggressive_push:
              "Engage more opponents and press mid-game fights to raise kills and damage.",
            aim_precision:
              "Tighten shot placement and ADS control to raise accuracyPercent and headshots.",
            healing_timing:
              "Trigger Litti Medkits and Chai Boosters earlier between firefights.",
            zone_rotation:
              "Rotate into the safe zone earlier to eliminate unnecessary zoneDamageTaken.",
          },
        },
      },
    });

    if (!result.answers) {
      res.status(400).json({
        error: "Match evaluation was blocked or returned no decision answers.",
        details: result.prompt_feedback ?? null,
      });
      return;
    }

    const {
      playstyle_archetype,
      combat_discipline,
      mvp_commendation,
      tactical_focus,
    } = result.answers;

    if (
      playstyle_archetype?.type !== "choice" ||
      combat_discipline?.type !== "score" ||
      mvp_commendation?.type !== "noul" ||
      tactical_focus?.type !== "choice"
    ) {
      res.status(502).json({
        error: "Unexpected answer schema from Decisions API.",
      });
      return;
    }

    const topLevelIndex = Object.entries(combat_discipline.probabilities).sort(
      ([, a], [, b]) => b - a,
    )[0]?.[0];

    res.json({
      evaluation: {
        playstyle: {
          choice: playstyle_archetype.choice,
          confidence: playstyle_archetype.confidence,
          probabilities: playstyle_archetype.probabilities,
        },
        combatDiscipline: {
          score: combat_discipline.score,
          normalized: combat_discipline.score / (DISCIPLINE_CRITERIA.length - 1),
          topLevelLabel: topLevelIndex
            ? combat_discipline.legend[topLevelIndex] ?? ""
            : "",
          confidence: combat_discipline.confidence,
          probabilities: combat_discipline.probabilities,
          legend: combat_discipline.legend,
        },
        mvpCommendation: {
          awarded: mvp_commendation.noul >= 0.55,
          probability: mvp_commendation.noul,
          confidence: mvp_commendation.confidence,
        },
        tacticalFocus: {
          choice: tactical_focus.choice,
          confidence: tactical_focus.confidence,
          probabilities: tactical_focus.probabilities,
        },
      },
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to evaluate match telemetry.";
    const status =
      message.includes("not configured") || message.includes("API_KEY")
        ? 500
        : 502;
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Patna Royale server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
