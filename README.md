# CodeLens AI
React + FastAPI code review assistant using Gemini structured output and Ruff static analysis for Python. Submitted code is never executed. AI findings and scores are advisory, not verified results.

## Setup (Windows PowerShell)
Install Python 3.11+ and Node.js 20+ first.

Terminal 1:
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```
Edit backend/.env and set GEMINI_API_KEY from Google AI Studio. The default model is configurable; choose one available to your account.
```powershell
.\.venv\Scripts\python.exe -m uvicorn main:app --reload
```
Terminal 2 (from project root):
```powershell
cd frontend
npm install
npm run dev
```
Open http://localhost:5173. API docs: http://localhost:8000/docs.

## Tests
From backend: `.\.venv\Scripts\python.exe -m pytest`.
These tests cover health, input validation, missing credentials and Ruff. They do not evaluate live LLM accuracy.

## Evaluation
Try the default empty-list example (division by zero), `print(undefined_name)` (undefined variable), and a correct function such as `def add(a,b): return a+b`. Compare findings with expected behavior, record false positives and missed bugs, and manually test corrected code in a safe environment. Do not claim evaluation results until measured.

## Deployment
Backend: Render Python service, root backend, build `pip install -r requirements.txt`, start `uvicorn main:app --host 0.0.0.0 --port $PORT`. Set GEMINI_API_KEY, GEMINI_MODEL and FRONTEND_ORIGINS to the deployed frontend origin. Frontend: Vercel, root frontend, Vite preset, VITE_API_URL set to backend URL. Before public deployment add authentication/rate limiting and usage controls to prevent API quota abuse.

## Privacy
Code is sent to Gemini. Do not submit confidential code or secrets. Keep API keys server-side and never commit .env.
