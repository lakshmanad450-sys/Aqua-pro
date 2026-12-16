import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please check your API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return { status: 500, message: raw };
  }
  if (
    raw.includes('API_KEY_INVALID') ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('403')
  ) {
    return {
      status: 403,
      message:
        'Gemini API key was rejected. Please verify your API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'Gemini API quota temporarily exceeded. Please wait a moment and try again, or check your key in Settings > Secrets.',
    };
  }
  return {
    status: 502,
    message: `AI Coach service error: ${raw}`,
  };
}

const ADVICE_ITEM_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    rowKey: {
      type: Type.STRING,
      description: 'Exact rowKey passed in the input list.',
    },
    diagnosis: {
      type: Type.STRING,
      description:
        '2-sentence biomechanics & pacing diagnosis explaining why their seconds/ms went up.',
    },
    bestAdvice: {
      type: Type.STRING,
      description:
        'Clear, direct primary coaching advice for their very next training session.',
    },
    tricks: {
      type: Type.ARRAY,
      description: '4 specific, actionable swimming speed tricks.',
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          detail: { type: Type.STRING },
          expectedGainMs: {
            type: Type.STRING,
            description: 'Estimated ms saved, e.g. "120–180 ms"',
          },
        },
        required: ['title', 'detail', 'expectedGainMs'],
      },
    },
    fixDrill: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        prescription: {
          type: Type.STRING,
          description: 'Exact reps, distance, and rest interval.',
        },
        cue: {
          type: Type.STRING,
          description: 'Short mental cue the swimmer focuses on.',
        },
      },
      required: ['name', 'prescription', 'cue'],
    },
  },
  required: ['rowKey', 'diagnosis', 'bestAdvice', 'tricks', 'fixDrill'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // 1. Automatic Batch Low-Performance Feedback & Speed Tricks (structured JSON)
  app.post('/api/ai/auto-low-performance-feedback', async (req, res) => {
    try {
      const { swimmers } = req.body as {
        swimmers?: {
          rowKey: string;
          swimmerName: string;
          swimmerCode: string;
          ageGroup: string;
          squad: string;
          stroke: string;
          distance: string;
          currentBestSeconds: number | null;
          previousBestSeconds: number | null;
          deltaSeconds: number | null;
          targetSeconds: number | null;
          gapToTargetSeconds: number | null;
          recentHistory?: string;
        }[];
      };

      if (!Array.isArray(swimmers) || swimmers.length === 0) {
        return res
          .status(400)
          .json({ error: 'Swimmers array is required for automatic feedback.' });
      }

      const batch = swimmers.slice(0, 12);
      const ai = getAiClient();

      const swimmerDescriptions = batch
        .map((s, idx) => {
          const deltaText =
            s.deltaSeconds != null
              ? `+${Math.abs(s.deltaSeconds).toFixed(3)}s (${Math.round(
                  Math.abs(s.deltaSeconds) * 1000
                )} ms slower)`
              : 'Behind target';
          const targetText =
            s.targetSeconds != null
              ? `Target ${s.targetSeconds.toFixed(3)}s (Gap ${
                  s.gapToTargetSeconds != null
                    ? `${s.gapToTargetSeconds.toFixed(3)}s`
                    : 'N/A'
                })`
              : 'No target set';
          return [
            `${idx + 1}. rowKey="${s.rowKey}" | ${s.swimmerCode} ${s.swimmerName} (${s.ageGroup}, ${s.squad})`,
            `   Event: ${s.distance} ${s.stroke} | Current: ${
              s.currentBestSeconds != null
                ? `${s.currentBestSeconds.toFixed(3)}s`
                : 'N/A'
            } | Prev: ${
              s.previousBestSeconds != null
                ? `${s.previousBestSeconds.toFixed(3)}s`
                : 'N/A'
            } | Low Perf: ${deltaText} | ${targetText}`,
            s.recentHistory ? `   Recent Splits: ${s.recentHistory}` : '',
          ]
            .filter(Boolean)
            .join('\n');
        })
        .join('\n\n');

      const prompt = [
        'Automatically analyze each low-performance swimmer below whose seconds/milliseconds went UP (or who is behind target) and return tailored coaching feedback for EVERY single rowKey listed.',
        'For each swimmer, provide: (1) concise root-cause diagnosis, (2) single best coaching advice, (3) 4 concrete swimming speed tricks with estimated milliseconds saved, and (4) 1 targeted pool fix drill with exact reps/rest and cue.',
        '',
        swimmerDescriptions,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'You are an automated elite swimming biomechanics & performance engine. Return crisp, stroke-specific, age-appropriate feedback and millisecond-dropping speed tricks for every swimmer provided, preserving each exact rowKey.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: ADVICE_ITEM_SCHEMA,
          },
        },
      });

      const items = JSON.parse((response.text ?? '[]').trim());
      return res.json({ items });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Single-Swimmer Refresh Advice & Speed Tricks (structured JSON)
  app.post('/api/ai/low-performance-advice', async (req, res) => {
    try {
      const {
        rowKey,
        swimmerName,
        swimmerCode,
        ageGroup,
        squad,
        stroke,
        distance,
        currentBestSeconds,
        previousBestSeconds,
        deltaSeconds,
        targetSeconds,
        gapToTargetSeconds,
        recentHistory,
      } = req.body as {
        rowKey?: string;
        swimmerName?: string;
        swimmerCode?: string;
        ageGroup?: string;
        squad?: string;
        stroke?: string;
        distance?: string;
        currentBestSeconds?: number | null;
        previousBestSeconds?: number | null;
        deltaSeconds?: number | null;
        targetSeconds?: number | null;
        gapToTargetSeconds?: number | null;
        recentHistory?: string;
      };

      if (!swimmerName || !stroke || !distance) {
        return res
          .status(400)
          .json({ error: 'Swimmer name, stroke, and distance are required.' });
      }

      const ai = getAiClient();

      const prompt = [
        `Analyze this low-performance swimming result and provide the best coaching advice and practical speed tricks to drop their time back down:`,
        `- rowKey: ${rowKey ?? 'single'}`,
        `- Swimmer: ${swimmerCode ?? ''} ${swimmerName} (${ageGroup ?? 'Group I'}, ${squad ?? 'Squad'})`,
        `- Event: ${distance} ${stroke}`,
        `- Current Period Best: ${currentBestSeconds != null ? `${currentBestSeconds.toFixed(3)}s` : 'N/A'}`,
        `- Previous Period Best: ${previousBestSeconds != null ? `${previousBestSeconds.toFixed(3)}s` : 'N/A'}`,
        `- Time Change (Low Performance): ${deltaSeconds != null ? `+${Math.abs(deltaSeconds).toFixed(3)}s (${Math.round(Math.abs(deltaSeconds) * 1000)} ms slower)` : 'Behind target'}`,
        targetSeconds != null
          ? `- Target Timing: ${targetSeconds.toFixed(3)}s (Gap to target: ${gapToTargetSeconds != null ? `${gapToTargetSeconds.toFixed(3)}s` : 'N/A'})`
          : '- Target Timing: Not set yet',
        recentHistory ? `- Recent Splits: ${recentHistory}` : '',
        '',
        'Provide a sharp root-cause diagnosis, the single best coaching advice, 4 concrete speed tricks (with estimated milliseconds each trick can save), and 1 targeted pool drill set with exact reps/rest.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'You are an elite swimming coach specializing in diagnosing millisecond/second regressions and giving actionable technical tricks.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: ADVICE_ITEM_SCHEMA,
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json({ advice: parsed });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Everyday Updated Swimming Workout endpoint (7-day schedule + Freestyle/Main Stroke + unique every day)
  app.post('/api/ai/daily-workout', async (req, res) => {
    try {
      const {
        dateISO,
        dayName,
        scheduleCategory,
        scheduleDescription,
        strokePlan,
        ageGroup,
        weakEventsSummary,
        previousWorkoutTitles,
      } = req.body as {
        dateISO?: string;
        dayName?: string;
        scheduleCategory?: string;
        scheduleDescription?: string;
        strokePlan?: string;
        ageGroup?: string;
        weakEventsSummary?: string;
        previousWorkoutTitles?: string[];
      };

      const targetDate = dateISO || new Date().toISOString().slice(0, 10);
      const ai = getAiClient();
      const avoidedTitles = Array.isArray(previousWorkoutTitles)
        ? previousWorkoutTitles.filter(Boolean).slice(0, 10)
        : [];

      const prompt = [
        `Design a brand-new, unique daily swimming pool workout for ${dayName || 'Today'} (${targetDate}).`,
        `- MANDATORY Weekly Schedule Slot: ${scheduleCategory || 'Daily Swimming Session'}`,
        scheduleDescription ? `- Schedule Rule: ${scheduleDescription}` : '',
        `- Stroke Plan: ${strokePlan || 'Freestyle + Main Stroke (Conventional 4-Stroke balance)'}`,
        `- Target Age Group: ${ageGroup || 'All Groups (Groups I–VI)'}`,
        weakEventsSummary
          ? `- Current Low-Performance Events to Address: ${weakEventsSummary}`
          : '- Squad Goal: Improve millisecond drops, turns, underwater streamlines, and race-pace consistency.',
        avoidedTitles.length > 0
          ? `- IMPORTANT UNIQUENESS RULE: Every day must be a DIFFERENT workout! Do NOT repeat these previous workout titles or sets: ${avoidedTitles.join(' | ')}`
          : '- Make this workout fresh, specific, and distinct for this exact calendar date.',
        '',
        'Strictly follow the weekly schedule rule:',
        '- If Short Distance Workout: focus on 25m/50m/75m/100m speed, starts, breakouts, turns, and fast rest intervals.',
        '- If Long Distance Workout or Saturday Long Distance: focus on 200m/400m/800m aerobic volume, descending pace, and negative splits.',
        '- If Timings or Timings & Long Distance: include proper race warm-up, official timed swims (Freestyle + Main Stroke) for millisecond logging, plus distance/aerobic support.',
        '- Always weave Freestyle + Swimmer Main Stroke + Conventional stroke mechanics cleanly across the 5 blocks: Warm-Up, Technical Drills, Main Set, Kick & Pull, and Cool-Down.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'You are a head Olympic swimming coach generating a unique, never-repeated daily swimming workout strictly aligned with the club 7-day weekly schedule (Sun Timings & Long Distance, Mon Holiday, Tue Short Distance, Wed Long Distance, Thu Timings, Fri Short Distance, Sat Long Distance) and Freestyle + Main Stroke conventional training.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description:
                  'Unique punchy daily session title matching today schedule, e.g. "Tuesday Short-Course Breakout Sprints".',
              },
              focusTag: {
                type: Type.STRING,
                description:
                  'Short training focus label, e.g. "Short Distance · Freestyle + Main Stroke".',
              },
              totalMeters: {
                type: Type.INTEGER,
                description: 'Total session volume in meters.',
              },
              durationMinutes: {
                type: Type.INTEGER,
                description: 'Estimated pool time in minutes.',
              },
              coachNote: {
                type: Type.STRING,
                description: '1–2 sentence daily deck briefing for swimmers.',
              },
              dailyTricks: {
                type: Type.ARRAY,
                description:
                  '3 quick swimming tricks of the day to shave milliseconds.',
                items: { type: Type.STRING },
              },
              blocks: {
                type: Type.ARRAY,
                description:
                  '5 ordered blocks: Warm-Up, Technical Drills, Main Set, Kick & Pull, Cool-Down.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    phase: {
                      type: Type.STRING,
                      description:
                        'e.g. Warm-Up, Technical Drills, Main Set, Kick & Pull, Cool-Down',
                    },
                    meters: { type: Type.INTEGER },
                    sets: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          description: {
                            type: Type.STRING,
                            description:
                              'e.g. "6 × 50m Main Stroke / Freestyle Alt @ Race Pace"',
                          },
                          interval: {
                            type: Type.STRING,
                            description: 'e.g. "@ 1:05 or 20s rest"',
                          },
                          intensity: {
                            type: Type.STRING,
                            description:
                              'e.g. "Easy", "Drill", "Timings", "Threshold", "Sprint"',
                          },
                        },
                        required: ['description', 'interval', 'intensity'],
                      },
                    },
                    trickTip: {
                      type: Type.STRING,
                      description: 'One concrete technique cue for this block.',
                    },
                  },
                  required: ['id', 'phase', 'meters', 'sets', 'trickTip'],
                },
              },
            },
            required: [
              'title',
              'focusTag',
              'totalMeters',
              'durationMinutes',
              'coachNote',
              'dailyTricks',
              'blocks',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json({
        workout: {
          ...parsed,
          dateISO: targetDate,
          dayName: dayName || '',
          scheduleCategory: scheduleCategory || '',
          strokePlan: strokePlan || 'Freestyle + Main Stroke (Conventional)',
          ageGroup: ageGroup || 'All',
          generatedAt: Date.now(),
        },
      });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AquaPulse Pro server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
