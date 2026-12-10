
"""MyBudgetAI API. Run with uvicorn server:app from v2/."""
from contextlib import contextmanager
from datetime import date
from hashlib import scrypt, sha256
from hmac import compare_digest
from pathlib import Path
from typing import Annotated, Literal
import json, os, re, secrets, sqlite3, time

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, StrictBool, field_validator, model_validator

app = FastAPI(title="MyBudgetAI", docs_url=None, redoc_url=None, openapi_url=None)
COOKIE = "mybudget_session"
TTL = 60 * 60 * 24 * 7
SECURE = os.getenv("BUDGET_HTTPS") == "1"
DEFAULT_DB = Path(__file__).with_name("budget.sqlite3")
CATS = Literal["Food", "Transport", "Shopping", "Bills", "Health", "Other"]
Money = Annotated[int, Field(strict=True, ge=1, le=99999999999)]
Saved = Annotated[int, Field(strict=True, ge=0, le=99999999999)]
Text = Annotated[str, Field(min_length=1, max_length=80, pattern=r"\S")]


@contextmanager
def db():
    conn = sqlite3.connect(os.getenv("BUDGET_DB", str(DEFAULT_DB)), timeout=10)
    try:
        conn.execute("PRAGMA foreign_keys=ON")
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL,
                salt BLOB NOT NULL, secret BLOB NOT NULL,
                budget TEXT NOT NULL DEFAULT '{"entries":[],"limits":{},"goals":[],"bills":[]}',
                rev INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY, owner INTEGER NOT NULL REFERENCES users(id),
                expires INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS attempts (address TEXT NOT NULL, attempted INTEGER NOT NULL);
            CREATE INDEX IF NOT EXISTS attempt_address ON attempts(address, attempted);
        """)
        with conn:
            yield conn
    finally:
        conn.close()


@app.middleware("http")
async def api_guards(request: Request, call_next):
    if request.url.path.startswith("/api/"):
        if request.method in ("POST", "PUT"):
            if request.headers.get("content-type", "").split(";")[0].lower() != "application/json":
                return JSONResponse({"detail":"JSON required."}, 415)
            length = request.headers.get("content-length")
            if length is None or not length.isdecimal():
                return JSONResponse({"detail":"Content-Length required."}, 411)
            if int(length) > 3_000_000:
                return JSONResponse({"detail":"Request is too large."}, 413)
            origin = request.headers.get("origin")
            expected = os.getenv("BUDGET_ORIGIN", str(request.base_url).rstrip("/"))
            if origin and origin != expected:
                return JSONResponse({"detail":"Cross-origin request denied."}, 403)
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
    else:
        response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Frame-Options"] = "DENY"
    return response


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Credentials(Strict):
    email: Annotated[str, Field(min_length=3, max_length=254)]
    password: Annotated[str, Field(min_length=12, max_length=128)]

    @field_validator("email")
    @classmethod
    def normalize(cls, value):
        value = value.lower().strip()
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value):
            raise ValueError("Enter a valid email address")
        return value


def check_day(value):
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        raise ValueError("Use YYYY-MM-DD")
    date.fromisoformat(value)
    return value


class Entry(Strict):
    id: Text
    memo: Annotated[str, Field(min_length=1, max_length=140, pattern=r"\S")]
    date: str
    kind: Literal["Income","Expense"]
    cat: CATS
    amount: Money
    _day = field_validator("date")(check_day)


class Goal(Strict):
    id: Text
    name: Text
    target: Money
    saved: Saved


class Bill(Strict):
    id: Text
    name: Text
    date: str
    amount: Money
    paid: StrictBool
    _day = field_validator("date")(check_day)


class Budget(Strict):
    entries: Annotated[list[Entry], Field(max_length=5000)]
    limits: Annotated[dict[str, dict[CATS, Money]], Field(max_length=120)]
    goals: Annotated[list[Goal], Field(max_length=100)]
    bills: Annotated[list[Bill], Field(max_length=1000)]

    @model_validator(mode="after")
    def check(self):
        for rows in (self.entries,self.goals,self.bills):
            if len({r.id for r in rows}) != len(rows):
                raise ValueError("Duplicate record IDs")
        for month in self.limits:
            check_day(month + "-01")
        return self


class Save(Strict):
    rev: Annotated[int, Field(strict=True, ge=0)]
    data: Budget


@app.exception_handler(RequestValidationError)
async def validation_error(_request, _error):
    return JSONResponse({"detail":"Please check the fields and record limits."}, 422)


@app.get("/api/health")
def health():
    return {"ok": True}


def key_for(password, salt):
    return scrypt(password.encode("utf-8"), salt=salt, n=2**15, r=8, p=1, maxmem=64*1024*1024)


def token_hash(token):
    return sha256(token.encode()).hexdigest()


def clear_current(conn, req):
    token = req.cookies.get(COOKIE)
    if token:
        conn.execute("DELETE FROM sessions WHERE token=?", (token_hash(token),))


def rate_limit(req):
    address = req.client.host if req.client else "unknown"
    now = int(time.time())
    with db() as conn:
        conn.execute("BEGIN IMMEDIATE")
        conn.execute("DELETE FROM attempts WHERE attempted<=?", (now-900,))
        count = conn.execute("SELECT count(*) FROM attempts WHERE address=?", (address,)).fetchone()[0]
        if count >= 12:
            raise HTTPException(429, "Too many sign-in attempts. Try again in 15 minutes.")
        conn.execute("INSERT INTO attempts VALUES (?,?)", (address, now))


def session(conn, req, res, owner, email):
    clear_current(conn, req)
    token = secrets.token_urlsafe(32)
    now = int(time.time())
    conn.execute("DELETE FROM sessions WHERE expires<=?", (now,))
    conn.execute("INSERT INTO sessions VALUES (?,?,?)", (token_hash(token), owner, now+TTL))
    res.set_cookie(COOKIE, token, max_age=TTL, httponly=True, secure=SECURE, samesite="strict", path="/api")
    return {"email": email}


@app.post("/api/register")
def register(details: Credentials, req: Request, res: Response):
    rate_limit(req)
    salt = secrets.token_bytes(16)
    key = key_for(details.password, salt)
    try:
        with db() as conn:
            cur = conn.execute("INSERT INTO users(email,salt,secret) VALUES (?,?,?)", (details.email,salt,key))
            return session(conn,req,res,cur.lastrowid,details.email)
    except sqlite3.IntegrityError:
        raise HTTPException(409, "Could not register. If you already have an account, sign in.") from None


@app.post("/api/login")
def login(details: Credentials, req: Request, res: Response):
    rate_limit(req)
    with db() as conn:
        row = conn.execute("SELECT id,email,salt,secret FROM users WHERE email=?", (details.email,)).fetchone()
    check = key_for(details.password,row[2] if row else b"\x00"*16)
    if not row or not compare_digest(check,row[3]):
        raise HTTPException(401, "Email or password is incorrect.")
    with db() as conn:
        return session(conn,req,res,row[0],row[1])


def current(req: Request):
    token = req.cookies.get(COOKIE)
    if token:
        with db() as conn:
            user = conn.execute("""SELECT u.id,u.email FROM sessions s JOIN users u ON u.id=s.owner
                WHERE s.token=? AND s.expires>?""",(token_hash(token),int(time.time()))).fetchone()
        if user:
            return user
    raise HTTPException(401,"Sign in to access your account.")


@app.post("/api/logout")
def logout(req: Request, res: Response):
    with db() as conn:
        clear_current(conn,req)
    res.delete_cookie(COOKIE,path="/api",secure=SECURE,httponly=True,samesite="strict")
    return {"ok":True}


@app.get("/api/state")
def load(user=Depends(current)):
    with db() as conn:
        data,rev = conn.execute("SELECT budget,rev FROM users WHERE id=?", (user[0],)).fetchone()
    return {"data":json.loads(data),"rev":rev,"email":user[1]}


@app.put("/api/state")
def save(update: Save,user=Depends(current)):
    with db() as conn:
        cur = conn.execute("UPDATE users SET budget=?,rev=rev+1 WHERE id=? AND rev=?",
                           (update.data.model_dump_json(),user[0],update.rev))
        if cur.rowcount != 1:
            raise HTTPException(409,"This account changed in another tab or device. Reload before trying again.")
    return {"rev":update.rev+1}


dist = Path(__file__).with_name("dist")
if (dist/"assets").is_dir():
    app.mount("/assets",StaticFiles(directory=dist/"assets"),name="assets")


@app.get("/",include_in_schema=False)
def frontend():
    if (dist/"index.html").exists():
        return FileResponse(dist/"index.html")
    return JSONResponse({"detail":"Run npm run dev or build the frontend with npm run build."}, 503)
