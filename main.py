"""
Spin + Sketch — FastAPI backend
--------------------------------
Features:
  - 10 static, family-friendly art prompts
  - Submissions stored in SQLite (drawing saved as a base64 string)
  - Anonymous comments (nickname typed per comment, no accounts)
  - Serves the static frontend from /static
"""

import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

# ---------------------------------------------------------------------------
# App setup
# ---------------------------------------------------------------------------

app = FastAPI(title="Spin + Sketch API")

# Allow all origins so the frontend can be served from anywhere during dev.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_PATH = "spin_sketch.db"

# The 10 static, family-friendly prompts shown on the wheel.
PROMPTS = [
    "A cat wearing a wizard hat",
    "A house made of candy",
    "A robot watering flowers",
    "A dancing pineapple",
    "A dragon reading a book",
    "A penguin on a skateboard",
    "A castle in the clouds",
    "A friendly sea monster",
    "A rocket made of vegetables",
    "A turtle with a tiny umbrella",
]


# ---------------------------------------------------------------------------
# Database helpers
# ---------------------------------------------------------------------------

@contextmanager
def get_db():
    """Open a SQLite connection with dict-like rows, auto-close afterwards."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db():
    """Create tables on startup if they don't exist yet."""
    with get_db() as db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS submissions (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                prompt      TEXT    NOT NULL,
                image_b64   TEXT    NOT NULL,   -- base64 data URL of the drawing
                created_at  TEXT    NOT NULL
            )
        """)
        db.execute("""
            CREATE TABLE IF NOT EXISTS comments (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                submission_id INTEGER NOT NULL REFERENCES submissions(id),
                nickname      TEXT    NOT NULL,
                text          TEXT    NOT NULL,
                created_at    TEXT    NOT NULL
            )
        """)


@app.on_event("startup")
def on_startup():
    init_db()


def now_iso() -> str:
    """UTC timestamp in ISO-8601 format."""
    return datetime.now(timezone.utc).isoformat()


# ---------------------------------------------------------------------------
# Pydantic models (request validation)
# ---------------------------------------------------------------------------

class SubmissionIn(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=200)
    image_b64: str = Field(..., min_length=10)  # base64 data URL


class CommentIn(BaseModel):
    nickname: str = Field(..., min_length=1, max_length=30)
    text: str = Field(..., min_length=1, max_length=500)


# ---------------------------------------------------------------------------
# API endpoints
# ---------------------------------------------------------------------------

@app.get("/prompts")
def get_prompts():
    """Return the fixed list of 10 wheel prompts."""
    return {"prompts": PROMPTS}


@app.post("/submissions", status_code=201)
def create_submission(sub: SubmissionIn):
    """Save a drawing (base64) together with the prompt the user received."""
    # Basic sanity check: must look like a PNG/JPEG data URL
    if not sub.image_b64.startswith("data:image/"):
        raise HTTPException(status_code=400, detail="image_b64 must be an image data URL")

    with get_db() as db:
        cur = db.execute(
            "INSERT INTO submissions (prompt, image_b64, created_at) VALUES (?, ?, ?)",
            (sub.prompt, sub.image_b64, now_iso()),
        )
        return {"id": cur.lastrowid, "message": "Submission saved!"}


@app.get("/submissions")
def list_submissions():
    """Return all submissions, newest first, including comment counts."""
    with get_db() as db:
        rows = db.execute("""
            SELECT s.id, s.prompt, s.image_b64, s.created_at,
                   COUNT(c.id) AS comment_count
            FROM submissions s
            LEFT JOIN comments c ON c.submission_id = s.id
            GROUP BY s.id
            ORDER BY s.id DESC
        """).fetchall()
        return {"submissions": [dict(r) for r in rows]}


@app.post("/submissions/{submission_id}/comments", status_code=201)
def add_comment(submission_id: int, comment: CommentIn):
    """Add an anonymous comment (nickname typed by the user, no account)."""
    with get_db() as db:
        exists = db.execute(
            "SELECT 1 FROM submissions WHERE id = ?", (submission_id,)
        ).fetchone()
        if not exists:
            raise HTTPException(status_code=404, detail="Submission not found")

        cur = db.execute(
            "INSERT INTO comments (submission_id, nickname, text, created_at) "
            "VALUES (?, ?, ?, ?)",
            (submission_id, comment.nickname.strip(), comment.text.strip(), now_iso()),
        )
        return {"id": cur.lastrowid, "message": "Comment added!"}


@app.get("/submissions/{submission_id}/comments")
def list_comments(submission_id: int):
    """Return all comments for one submission, oldest first."""
    with get_db() as db:
        exists = db.execute(
            "SELECT 1 FROM submissions WHERE id = ?", (submission_id,)
        ).fetchone()
        if not exists:
            raise HTTPException(status_code=404, detail="Submission not found")

        rows = db.execute(
            "SELECT id, nickname, text, created_at FROM comments "
            "WHERE submission_id = ? ORDER BY id ASC",
            (submission_id,),
        ).fetchall()
        return {"comments": [dict(r) for r in rows]}


# ---------------------------------------------------------------------------
# Serve frontend
# ---------------------------------------------------------------------------

app.mount("/static", StaticFiles(directory="static"), name="static")


@app.get("/")
def index():
    """Serve the single-page frontend."""
    return FileResponse("static/index.html")