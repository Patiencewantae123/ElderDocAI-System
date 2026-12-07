# ElderDocAI System

Evidence-grounded, rule-bounded retrieval-augmented generation (RAG) assistant for elderly care. The backend (FastAPI) retrieves relevant passages from a geriatric-care knowledge base, grounds LLM answers in that evidence, applies a reliability gate with adaptive accept/refine/re-retrieve/reject decisions, and incorporates a deterministic care-state layer derived from real user profile, medication, appointment, and conversation-history signals. A React frontend provides the user-facing application.

This repository also contains the frozen GeriLit-Gold v1.1 benchmark and Experiment 1–5 evaluation artifacts reported in the companion research paper, plus the corpus build recipe, human-calibration package, and evaluation code.

---

## 1. Project Summary

| Capability | Description |
|---|---|
| Hybrid retrieval | Dense vector search (FAISS, `BAAI/bge-base-en-v1.5`) + BM25 lexical search + CrossEncoder reranking (`cross-encoder/ms-marco-MiniLM-L-6-v2`) → top-3 evidence passages |
| Evidence-grounded generation | LLM answers constrained to retrieved source evidence only (temperature 0, `top_p` 0.1, `top_k` 10 via Ollama `llama3.2:latest`); no outside medical knowledge |
| Reliability gating | Five-dimensional reliability score (authority, relevance, support, coverage, consistency; weights 0.3/0.3/0.2/0.1/0.1) with accept/refine/re-retrieve/reject policy (`config/reliability_config.json`) |
| Care-state adaptation | Deterministic care-state estimator from real user inputs (profile, medications, appointments, conversation history); no synthetic data; states: no-data/stable/low/moderate/high activity |
| Application backend | FastAPI with `POST /ask` question-answering endpoint plus profile, medication, appointment, check-in, exercise, and blood-pressure routers |
| Frontend | React UI consuming the backend API, with a real-time 3D AI care assistant (animated avatar with lip-sync) on the dashboard; see [§9.1](#91-3d-ai-care-assistant-avatar) |
| Research evaluation | Frozen GeriLit-Gold v1.1 benchmark (121 questions, 45 PMCIDs, 116 gold chunks) with Experiments 1–5, judge reproducibility, confidence intervals, and human calibration |

---

## 2. Architecture / Processing Workflow

The RAG pipeline (`scripts/rag_chat.py`) executes the following sequence for each user question:

1. **Adaptive context** — load the user's care state from `scripts/care_state.py` (real profile, medication, appointment, and conversation-history signals; deterministic, non-clinical).
2. **Hybrid retrieval** — `scripts/retrieval_router.py` selects a backend (`ELDERDOCAI_RETRIEVAL_BACKEND` env var; default `legacy`). The legacy backend (`scripts/hybrid_retrieval.py`) runs FAISS dense search with BGE embeddings and BM25 keyword search, fuses scores 0.6/0.4, and reranks with a CrossEncoder. The `geri_lit` backend uses the frozen GeriLit corpus (`datasets/elderdocai_geriLit/`).
3. **Evidence preparation** — convert retrieved chunks to the evidence format expected by the reliability evaluator.
4. **Reliability evaluation** — `scripts/reliability_evaluation.py` scores authority, relevance, support, coverage, and consistency using weights from `config/reliability_config.json`.
5. **Adaptive decision** — `scripts/adaptive_decision_controller.py` maps the reliability score to ACCEPT / REFINE / RE-RETRIEVE / REJECT (thresholds: accept ≥ 0.80, refine ≥ 0.65, re-retrieve ≥ 0.45; budgets: one refinement, one re-retrieval).
6. **Grounded prompt** — `scripts/build_grounded_prompt.py` builds a strict evidence-only prompt; the care-state block is explicitly marked as response adaptation, not evidence.
7. **Generation** — Ollama `llama3.2:latest` (temperature 0) produces the final answer. Sources are not displayed to the user.

The FastAPI backend (`api/main.py`) exposes `POST /ask` and connects the RAG service to the SQLite database for user profiles, medications, appointments, check-ins, exercise, and blood-pressure records.

---

## 3. Technology Stack

| Layer | Technology |
|---|---|
| Backend framework | FastAPI (`fastapi==0.140.0`, `uvicorn==0.51.0`) |
| Database | SQLite via SQLAlchemy (`SQLAlchemy==2.0.51`) |
| LLM / judge | Ollama `llama3.2:latest` via `ollama==0.6.2` Python client |
| Embeddings | `sentence-transformers==5.6.0` (`BAAI/bge-base-en-v1.5`) |
| Vector index | `faiss-cpu==1.14.3` |
| Sparse retrieval | `rank-bm25==0.2.2` |
| Reranking | `transformers==5.14.1`, `torch==2.13.0`, `tokenizers==0.22.2` |
| Frontend | React (`react-scripts==5.0.1`) |
| 3D assistant | `three@0.172`, `@react-three/fiber@8`, `@react-three/drei@9`; CC0 MPFB/MakeHuman GLB avatar with ARKit blendshapes and Oculus visemes |

See `requirements.txt` for the full pinned dependency list (54 packages).

---

## 4. Repository Structure

```
ElderDocAI-System-clean/
├── README.md                      # this file
├── requirements.txt               # pinned Python dependencies
├── create_tables.py               # one-time SQLite table creation
├── database.py                    # SQLAlchemy engine, session, get_db()
├── dataset_inventory.md           # knowledge-base dataset inventory
├── SCI_PAPER_DRAFT.md             # research manuscript draft
├── api/                           # FastAPI backend
│   ├── main.py                    # app, CORS, POST /ask endpoint
│   ├── profile.py                 # user profile router (POST /)
│   ├── medication.py              # medication router (POST/GET/PATCH/DELETE)
│   ├── appointment.py             # appointment router (POST/GET/DELETE)
│   ├── reminder.py                # reminder router
│   ├── check_ins.py               # check-in router
│   ├── exercise.py                # exercise router
│   └── blood_pressure.py          # blood-pressure router
│   └── dependencies.py            # require_user helper
├── models/                        # SQLAlchemy models
│   ├── user.py, medication.py, appointment.py,
│   │   check_in.py, exercise_record.py, blood_pressure_record.py
├── config/
│   └── reliability_config.json    # reliability weights and decision thresholds
├── scripts/                       # RAG pipeline and utilities
│   ├── rag_chat.py                # reliability-gated generation pipeline
│   ├── retrieval_router.py        # backend selection (legacy / geri_lit)
│   ├── hybrid_retrieval.py        # legacy dense + BM25 + CrossEncoder retrieval
│   ├── geri_lit_retriever.py      # GeriLit corpus retriever
│   ├── geri_lit_adapter.py        # GeriLit → legacy evidence shape adapter
│   ├── reliability_evaluation.py  # five-dimensional reliability scoring
│   ├── adaptive_decision_controller.py  # ACCEPT/REFINE/RE-RETRIEVE/REJECT
│   ├── care_state.py              # deterministic care-state estimator
│   ├── build_grounded_prompt.py   # strict evidence-only prompt builder
│   ├── carebuddy_service.py       # service layer tying RAG + API together
│   ├── evaluate_*.py              # retrieval / faithfulness / relevance / baselines / ablation / latency
│   └── build_*.py, extract_*.py, clean_*.py, chunk_*.py   # corpus build utilities
├── tests/                         # API, retrieval, BM25, care-state, reliability-gate tests
├── frontend/                      # React UI
│   ├── src/
│   │   ├── App.js, index.js
│   │   ├── components/, screens/, services/, ui/, voice_interface/, layout/
│   │   ├── components/digital_human/  # 3D AI care assistant (avatar, animation, lip-sync)
│   │   ├── services/ragApi.js     # /ask client
│   │   ├── services/dailyCareApi.js   # check-in / exercise / blood-pressure clients
│   │   └── services/reminderApi.js    # reminder client
│   ├── public/
│   │   └── models/elderdoc-assistant.glb  # 3D assistant model (CC0, ~4.8 MB)
│   ├── avatar-pipeline/           # optional: rebuilds the avatar GLB from its CC0 source
│   ├── package.json
│   ├── package-lock.json
│   └── .env.example               # REACT_APP_API_URL=http://127.0.0.1:8000
├── data/                          # application data (runtime)
│   ├── geri_lit_gold_v1_1.json    # FROZEN GeriLit-Gold v1.1 benchmark
│   ├── geri_lit_gold.json         # GeriLit-Gold v1.0 (superseded)
│   ├── gold_qa_evaluation.json    # gold QA results
│   ├── gold_qa_extended.json      # extended gold QA results
│   ├── raw_documents/             # source documents (caregiver manuals, healthy aging, hospital FAQs, medication info)
│   └── evaluation_results/        # prior experiment result sets
├── docs/screenshots/avatar/       # 3D assistant screenshots used in this README
├── datasets/
│   ├── elderdocai_geriLit/        # GeriLit corpus build recipe + frozen artifacts
│   │   ├── discover_candidates.py, select_candidates.py, download_fulltext.py
│   │   ├── chunk_jats.py, build_bm25_index.py, build_embeddings.py, build_faiss_index.py
│   │   ├── jats_enrich.py, assemble_validate.py, geri_lit_retriever.py
│   │   ├── chunks/chunks.jsonl                    # frozen chunk store
│   │   ├── index/                 # frozen embeddings.npy, faiss_index.bin, bm25.pkl, row_mapping.json
│   │   ├── manifest/              # download / candidate / accepted / excluded manifests
│   │   ├── metadata/              # corpus statistics, topic taxonomy, spec/policy docs,
│   │   │                          experiment1–5 outputs, task validations, paper_assembly
│   │   └── paper_assembly/        # human calibration, judge reliability, confidence intervals,
│   │                              failure diagnostics, manuscript figures/tables
│   └── synthea/                   # Synthea synthetic cohort build scripts (separate from
│                                   the real-signal care_state.py module)
└── .gitignore
```
---

## 5. Prerequisites

- Python 3 (recorded environment: Python 3.14.6)
- Ollama running locally with the `llama3.2:latest` model pulled
- Node.js and npm (for the frontend)

---

## 6. Installation

Create a virtual environment and install the pinned dependencies:

```bash
python -m venv venv
# Windows:
venv\Scripts\pip install -r requirements.txt
# macOS / Linux:
venv/bin/pip install -r requirements.txt
```

Create the SQLite database tables (one-time):

```bash
python create_tables.py
```

---

## 7. Environment Configuration

| Variable | Purpose | Default |
|---|---|---|
| `ELDERDOCAI_RETRIEVAL_BACKEND` | Retrieval backend: `legacy` (FAISS + BM25 + CrossEncoder) or `geri_lit` (frozen GeriLit corpus) | `legacy` |
| `ELDERDOCAI_LLM_MODEL` | Ollama model for generation | `llama3.2:latest` |
| `REACT_APP_API_URL` | Frontend API base URL | `http://127.0.0.1:8000` |

Frontend: copy `frontend/.env.example` to `frontend/.env` and adjust `REACT_APP_API_URL` if the backend runs on a different host or port.

---

## 8. Backend Execution

Start the FastAPI server:

```bash
uvicorn api.main:app --reload
```

The API listens on `http://127.0.0.1:8000` by default. The question-answering endpoint is `POST /ask` with body:

```json
{
  "question": "...",
  "user_id": 5,
  "user_profile": {...},
  "conversation_history": [...]
}
```

Create a user profile first via `POST /profile/` if you want profile-informed responses.

---

## 9. Frontend Execution

```bash
cd frontend
npm install
npm start
```

The React development server runs on `http://localhost:3000` and calls the backend at `REACT_APP_API_URL` (default `http://127.0.0.1:8000`). Port 3000 is one of the origins the backend's CORS settings allow.

To build for production, or to run the frontend unit tests:

```bash
cd frontend
npm run build
npm test -- --watchAll=false
```

### 9.1 3D AI Care Assistant (Avatar)

The dashboard's AI Assistant card shows **Minji**, a 3D care assistant rendered in real time with three.js (React Three Fiber). She is a full skinned, blendshape-animated 3D model, not a static image. She reacts to the conversation and lip-syncs the answers that the app reads aloud.

| Ready (idle) | Thinking (question sent) | Speaking (answer read aloud) |
|:---:|:---:|:---:|
| ![3D assistant idle](docs/screenshots/avatar/avatar-idle.png) | ![3D assistant thinking](docs/screenshots/avatar/avatar-thinking.png) | ![3D assistant speaking](docs/screenshots/avatar/avatar-speaking.png) |

![Dashboard chat with the 3D assistant speaking](docs/screenshots/avatar/dashboard-chat-speaking.png)

| Mobile (Korean) | Tablet |
|:---:|:---:|
| ![Mobile layout](docs/screenshots/avatar/mobile-korean.png) | ![Tablet layout](docs/screenshots/avatar/tablet.png) |

**Behaviour**

| Conversation state | What the assistant does |
|---|---|
| Idle | Gentle smile, breathing, subtle head and body motion, natural blinking (including occasional double blinks), eye saccades with eye-contact stabilisation |
| User typing | Attentive: leans in slightly, warmer smile |
| Listening (microphone) | Head tilt, empathetic brows, small nods; amber status |
| Thinking (waiting for `/ask`) | Acknowledging nod, looks up and aside, thoughtful brows and lips; "Thinking…" status |
| Speaking (text-to-speech) | Viseme lip-sync (English graphemes and Korean Hangul jamo), speech-driven head emphasis and brow raises; cyan glow and equalizer "Speaking" indicator |
| New answer | Short nod and smile |

Answers are read aloud in a **female voice** to match Minji (`frontend/src/components/voice_interface/voiceSelection.js`). Natural female voices are preferred where the browser offers them: Edge's Aria/Jenny (English) and SunHi (Korean), Chrome's Google voices, or Samantha/Yuna on macOS. Otherwise the app uses the Windows voices Zira (English) and Heami (Korean). If a language has only male voices installed, the pitch is raised slightly.

**Implementation** (`frontend/src/components/digital_human/`)

| File | Role |
|---|---|
| `AvatarView.jsx` | Assistant panel: status pill and speaking indicator, replay/stop control, loading progress, WebGL2 check, error boundary and fallback, pauses rendering when off screen |
| `AvatarStage.jsx` | Lazy-loaded R3F canvas: studio lighting with soft shadows, image-based lighting, responsive head-and-shoulders camera, adaptive resolution |
| `AvatarModel.jsx` | Loads the meshopt-compressed GLB, sets up skin, eye, hair and fabric materials, runs the animator every frame |
| `animation/AvatarAnimator.js` | Procedural animation: pose, breathing, head motion, gaze, blinks, expressions, gestures, visemes |
| `animation/lipSync.js` | Text-to-viseme timeline synchronised with SpeechSynthesis word boundaries; `attachAudio()` for audio-driven lip-sync |

The 3D code is split into its own bundle chunk, so the rest of the dashboard loads as before. If WebGL2 is not available or the model fails to load, the card shows a clearly labelled notice ("3D view unavailable") with a retry option. Chat and voice keep working. The backend API, RAG pipeline and database are not changed.

**Model and license.** `frontend/public/models/elderdoc-assistant.glb` (~4.8 MB) is built from the CC0 MPFB/MakeHuman avatar in [met4citizen/TalkingHead](https://github.com/met4citizen/TalkingHead). It has a Mixamo-compatible rig, 51 ARKit blendshapes and all 15 Oculus visemes. The build re-textures it with a white clinical coat and the ElderDocAI logo. To reproduce the model or swap in another one, see [`frontend/avatar-pipeline/README.md`](frontend/avatar-pipeline/README.md). To use a different GLB without rebuilding, set `REACT_APP_AVATAR_MODEL_URL` in `frontend/.env`.

**Future voice interaction.** Lip-sync accepts real audio as well as browser speech. For server-side TTS audio or a realtime voice stream:

```js
const detach = avatarSpeech.attachAudio(audioElementOrMediaStream); // mouth follows the audio
// ... later
detach();
```

`avatarSpeech` is the `SpeechAnimator` that `HomeScreen.jsx` creates and passes to `<AvatarView speech={...} />`.

---

## 10. Document-Processing Workflow

The GeriLit corpus build recipe lives in `datasets/elderdocai_geriLit/`:

- `discover_candidates.py` — PMC OA Subset discovery
- `select_candidates.py` — inclusion/exclusion selection
- `download_fulltext.py` — full-text download from official NLM tarballs
- `chunk_jats.py` — JATS chunking
- `build_embeddings.py` / `build_bm25_index.py` / `build_faiss_index.py` — index builders
- `jats_enrich.py` — JATS metadata enrichment
- `assemble_validate.py` — assembly and validation

Frozen outputs are committed under `datasets/elderdocai_geriLit/chunks/`, `datasets/elderdocai_geriLit/index/`, and `datasets/elderdocai_geriLit/manifest/`.

The legacy caregiver-manual corpus under `data/raw_documents/` is processed by `scripts/extract_text.py`, `scripts/clean_text.py`, `scripts/chunk_text.py`, `scripts/generate_embeddings.py`, `scripts/build_bm25_index.py`, and `scripts/build_faiss_index.py` for the default `legacy` retrieval backend.

---

## 11. Research Evaluation / Experiment Execution

The frozen GeriLit-Gold v1.1 benchmark and Experiments 1–5 are under `datasets/elderdocai_geriLit/metadata/`. These are read-only research artifacts; run scripts do not modify them.

Each evaluation script verifies the SHA-256 of frozen artifacts before and after every run; any change stops execution. Run each experiment twice (`--run-id 1` and `--run-id 2`) to reproduce the reported two-run results. The `--limit N` option optionally restricts each evaluation to the first N questions for diagnostics.

**Experiment 1 — Generation quality (n=121):**
```bash
python datasets/elderdocai_geriLit/metadata/experiment1_generation_evaluation/experiment1_generation_evaluation.py --run-id 1
python datasets/elderdocai_geriLit/metadata/experiment1_generation_evaluation/experiment1_generation_evaluation.py --run-id 2
python datasets/elderdocai_geriLit/metadata/experiment1_generation_evaluation/experiment1_validate.py
```

**Experiment 2 — Reliability-gating effectiveness (paired gate ON vs OFF):**
```bash
python datasets/elderdocai_geriLit/metadata/experiment2_gating_effectiveness/experiment2_gating_evaluation.py --run-id 1
python datasets/elderdocai_geriLit/metadata/experiment2_gating_effectiveness/experiment2_gating_evaluation.py --run-id 2
python datasets/elderdocai_geriLit/metadata/experiment2_gating_effectiveness/experiment2_validate.py
```

**Experiment 3 — Care-state adaptation (paired states):**
```bash
python datasets/elderdocai_geriLit/metadata/experiment3_care_state_adaptation/experiment3_evaluation.py --run-id 1
python datasets/elderdocai_geriLit/metadata/experiment3_care_state_adaptation/experiment3_evaluation.py --run-id 2
python datasets/elderdocai_geriLit/metadata/experiment3_care_state_adaptation/experiment3_validate.py
```

**Experiment 4 — Vanilla-RAG baseline (paired FULL vs VANILLA):**
```bash
python datasets/elderdocai_geriLit/metadata/experiment4_vanilla_baseline/experiment4_evaluation.py --run-id 1
python datasets/elderdocai_geriLit/metadata/experiment4_vanilla_baseline/experiment4_evaluation.py --run-id 2
python datasets/elderdocai_geriLit/metadata/experiment4_vanilla_baseline/experiment4_validate.py
```

**Experiment 5 — Generator-model comparison:**
```bash
python datasets/elderdocai_geriLit/metadata/experiment5_generator_models/experiment5_generation_evaluation.py --generator phi3.5 --run-id 1
python datasets/elderdocai_geriLit/metadata/experiment5_generator_models/experiment5_generation_evaluation.py --generator phi3.5 --run-id 2
```
Repeat for the other generator tags (`llama3.1:8b`, `qwen2.5:7b`, `mistral:7b`, `gemma2:9b`).

**Frozen retrieval-layer metrics:**
```bash
python datasets/elderdocai_geriLit/metadata/experiment5_generator_models/experiment5_retrieval_metrics.py
```

**Paper assembly scripts** (read-only):
```bash
cd datasets/elderdocai_geriLit/metadata/paper_assembly
python a2_judge_reliability/a2_judge_reliability.py
python a3_confidence_intervals/a3_confidence_intervals.py
python b4_v11_failure_diagnostics/b4_v11_failure_diagnostics.py
python c_manuscript/c7_c8_figures.py
```

---

## 12. Dataset and Artifact Organization

- `data/geri_lit_gold_v1_1.json` — FROZEN GeriLit-Gold v1.1 benchmark (121 questions, 45 PMCIDs, 116 gold chunks; SHA-256 recorded in the benchmark file).
- `data/geri_lit_gold.json` — GeriLit-Gold v1.0 (superseded).
- `data/gold_qa_evaluation.json` — gold QA results.
- `data/gold_qa_extended.json` — extended gold QA results.
- `data/raw_documents/` — source documents for the legacy caregiver-manual corpus.
- `data/evaluation_results/` — prior experiment result sets (legacy, superseded by the frozen GeriLit experiments).
- `datasets/elderdocai_geriLit/` — frozen GeriLit corpus (chunks, indexes, manifests) plus experiment metadata and paper-assembly artifacts.
- `datasets/synthea/` — Synthea synthetic cohort build scripts. **Note:** the production `scripts/care_state.py` module uses only real, current system inputs; no synthetic/Synthea data is used in the care-state estimator.

---

## 13. Reproducibility Notes

- Every experiment script is deterministic given the same inputs and writes only under its own directory.
- Experiment scripts verify the SHA-256 of frozen artifacts before and after every run; any change stops execution.
- The frozen benchmark SHA-256 is recorded in `data/geri_lit_gold_v1_1.json`.
- Experiment reproducibility manifests are stored as `experiment{N}_reproducibility.json` under each experiment directory.
- The production `scripts/care_state.py` module is deterministic: identical inputs always yield identical outputs, with no randomness and no dependence on wall-clock time other than the explicitly-passed `now` parameter.
- Reliability weights and decision thresholds are configured in `config/reliability_config.json` and loaded at runtime.

---

## 14. Limitations

- The system is an internal research prototype, not a clinical decision-support or diagnostic system. It does not diagnose conditions or predict medical risk.
- Care-state information adapts response structure and pacing only; it is not evidence and must not be turned into a medical claim.
- Generated answers are constrained to retrieved evidence but remain LLM outputs; they should not replace professional healthcare guidance.
- The `legacy` retrieval backend is the default (`ELDERDOCAI_RETRIEVAL_BACKEND` unset). The `geri_lit` backend must be explicitly selected to use the frozen GeriLit corpus.
- Frontend requires a running backend; `npm start` alone does not provide question-answering without the FastAPI service.

---

## 15. License

No license file is present in this repository. No license terms are stated.

