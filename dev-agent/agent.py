"""Pixel Alpha developer agent — runs on Christian's PC (2026-11-22).

Polls the error bot's job queue on pixel-alpha.com (it dials OUT; nothing
reaches into the PC, so no tunnel), and for each job:

  1. makes a fresh git worktree of each repo on branch devbot/job-<id>, from main;
  2. INVESTIGATES first, with no edit or commit tools; if code must change it
     sends a plan plus any unsaved / unpushed work on this PC, and stops. Only
     a tap on "Fix it" sends a `fix` job, and only that job may change code;
  3. runs Claude Code headless on the PC's Claude SUBSCRIPTION (no API key),
     with the read-only `pixel` MCP connector for live data and a tool
     allow-list: it can read, edit, run tests and commit — never push, deploy,
     SSH or curl;
  4. refuses to publish a change that mentions any private string the server
     lists (people's names, emails, customers' account names), because both
     GitHub repos are PUBLIC;
  5. pushes the branch and opens a pull request (gh), or hands back a
     pre-filled "open a pull request" link when gh is not installed;
  6. reports the private summary + links back; the bot relays them to the DM.

Nothing is merged or deployed here. Christian merges on GitHub.

Run:  python dev-agent/agent.py          (loop)
      python dev-agent/agent.py --once   (one claim, for testing)
Config: dev-agent/.env (gitignored) — see .env.example.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
import traceback
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent


def load_env(path: Path) -> dict[str, str]:
    out: dict[str, str] = {}
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            out[k.strip()] = v.strip().strip('"').strip("'")
    return out


ENV = {**load_env(HERE / ".env"), **{k: v for k, v in os.environ.items() if k.startswith("DEV_AGENT_")}}
API = ENV.get("DEV_AGENT_API", "https://pixel-alpha.com/api").rstrip("/")
KEY = ENV.get("DEV_AGENT_KEY", "")
MCP_KEY = ENV.get("DEV_AGENT_MCP_KEY", "")
MODEL = ENV.get("DEV_AGENT_MODEL", "opus")
POLL_SECONDS = int(ENV.get("DEV_AGENT_POLL_SECONDS", "10"))
CLAUDE_TIMEOUT = int(ENV.get("DEV_AGENT_CLAUDE_TIMEOUT", str(45 * 60)))
WORK = Path(ENV.get("DEV_AGENT_WORKDIR", str(Path.home() / ".devagent"))).expanduser()

# name -> (local repo, GitHub slug)
REPOS = {
    "web": (Path(ENV.get("DEV_AGENT_WEB_REPO", r"C:\Users\Xlythe\sinegual-crypto")), "xlythefx/sinegu_crypto"),
    "api": (Path(ENV.get("DEV_AGENT_API_REPO", r"C:\wamp64\www\sinegutrade-api")), "xlythefx/sinegu_crypto_api"),
}
# Installed packages a fresh worktree lacks: linked (a Windows junction), never copied.
LINKED_DIRS = {"web": ["node_modules"], "api": ["vendor"]}

ALLOWED_TOOLS = [
    "Read", "Edit", "Write", "Glob", "Grep", "TodoWrite", "mcp__pixel",
    "Bash(git status:*)", "Bash(git diff:*)", "Bash(git log:*)", "Bash(git show:*)",
    "Bash(git add:*)", "Bash(git commit:*)",
    "Bash(php vendor/bin/phpunit:*)", "Bash(php artisan test:*)",
    "Bash(npm run build:*)", "Bash(npm run lint:*)", "Bash(npx tsc:*)",
    "Bash(python -m pytest:*)", "Bash(ls:*)", "Bash(cd:*)",
]
DISALLOWED_TOOLS = [
    "Bash(git push:*)", "Bash(ssh:*)", "Bash(scp:*)", "Bash(curl:*)", "Bash(wget:*)",
    "Bash(python .claude/deploy_sinegualcrypto.py:*)", "Bash(python .claude/deploy_pixelpay.py:*)",
    "Read(**/.env)", "Read(**/*.creds.json)", "WebFetch",
]

# Until the owner taps "Fix it" the agent may only look. Denied by name too: a
# deny wins over anything the PC's own Claude settings allow.
WRITE_TOOLS = [
    "Edit", "Write", "NotebookEdit", "Bash(git add:*)", "Bash(git commit:*)",
]
INVESTIGATE_TOOLS = ["Read", "Glob", "Grep", "TodoWrite", "mcp__pixel",
                     "Bash(git status:*)", "Bash(git diff:*)", "Bash(git log:*)", "Bash(git show:*)", "Bash(ls:*)"]


def gh_path() -> str | None:
    """The GitHub CLI, also when it was installed after this process started (PATH is read at start)."""
    found = shutil.which("gh")
    if found:
        return found
    default = Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "GitHub CLI" / "gh.exe"
    return str(default) if default.exists() else None


def log(msg: str) -> None:
    print(time.strftime("%Y-%m-%d %H:%M:%S"), msg, flush=True)


# ---- the server ------------------------------------------------------------------

def api(method: str, path: str, body: dict | None = None) -> dict | None:
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(f"{API}{path}", data=data, method=method, headers={
        "X-Devbot-Agent-Key": KEY, "Accept": "application/json",
        "Content-Type": "application/json", "User-Agent": "pixel-dev-agent/1",
    })
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        log(f"server answered {e.code} on {path}")
        return None
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        log(f"server unreachable on {path}: {e}")
        return None


def progress(job_id: int, text: str) -> None:
    api("POST", f"/devbot/agent/jobs/{job_id}/progress", {"text": text})


def finish(job_id: int, ok: bool, summary: str, links: list[dict] | None = None, memory: dict | None = None,
           proposal: dict | None = None) -> None:
    body: dict = {"ok": ok, "summary": summary[:19000], "links": links or []}
    if memory:
        body["memory"] = memory
    if proposal:
        body["proposal"] = proposal
    api("POST", f"/devbot/agent/jobs/{job_id}/finish", body)


# ---- git -------------------------------------------------------------------------

def git(cwd: Path, *args: str, check: bool = True) -> str:
    r = subprocess.run(["git", *args], cwd=str(cwd), capture_output=True, text=True, encoding="utf-8", errors="replace")
    if check and r.returncode != 0:
        raise RuntimeError(f"git {' '.join(args[:3])} failed: {(r.stderr or r.stdout).strip()[:400]}")
    return r.stdout


def ahead_of_github(repo: Path) -> int:
    git(repo, "fetch", "-q", "origin", "main", check=False)
    out = git(repo, "rev-list", "--count", "origin/main..main", check=False).strip()
    return int(out) if out.isdigit() else 0


def work_in_progress() -> tuple[str, str]:
    """(what to tell the owner, its fingerprint): work on this PC a fix would not build on.

    A fix starts from local `main`, so uncommitted files and other branches are
    not in it, and unpushed commits keep its pull request from opening.
    ("", "") when everything is committed, pushed and on main.
    """
    lines: list[str] = []
    seen: list[str] = []
    for name, (repo, _slug) in REPOS.items():
        files = git(repo, "status", "--porcelain").splitlines()
        branch = git(repo, "rev-parse", "--abbrev-ref", "HEAD").strip()
        ahead = ahead_of_github(repo)
        if files:
            names = ", ".join(f[3:] for f in files[:5]) + ("…" if len(files) > 5 else "")
            lines.append(f"• {name}: {len(files)} uncommitted ({names}) - not in my copy")
        if branch != "main":
            lines.append(f"• {name}: you are on branch {branch}; I work from main")
        if ahead:
            lines.append(f"• {name}: {ahead} commit(s) not pushed - push first, or I cannot open the pull request")
        seen += [name, branch, str(ahead), *files]
    if not lines:
        return "", ""
    return "\n".join(lines), hashlib.sha256("\n".join(seen).encode()).hexdigest()[:32]


def outgoing_text(path: Path, branch: str) -> str:
    """What a push of `branch` adds to GitHub: each commit's message and patch.

    Never the Author / Date header. That is the PC's own git identity, already
    on every commit in the repo, and an email that holds a user's name made
    the private-data check refuse every change (job #3, 2026-11-25).
    """
    return git(path, "log", "-p", "--format=%B", f"main..{branch}")


def make_worktrees(job_id: int) -> dict[str, Path]:
    WORK.mkdir(parents=True, exist_ok=True)
    branch = f"devbot/job-{job_id}"
    trees: dict[str, Path] = {}
    for name, (repo, _slug) in REPOS.items():
        path = WORK / "worktrees" / f"job-{job_id}-{name}"
        if path.exists():
            git(repo, "worktree", "remove", "--force", str(path), check=False)
            shutil.rmtree(path, ignore_errors=True)
        git(repo, "worktree", "prune", check=False)
        git(repo, "worktree", "add", "-B", branch, str(path), "main")
        for d in LINKED_DIRS.get(name, []):
            src, dst = repo / d, path / d
            if src.exists() and not dst.exists():
                subprocess.run(["cmd", "/c", "mklink", "/J", str(dst), str(src)], capture_output=True)
        if name == "api":
            # The API tests need an APP_KEY and nothing else from .env: give them the
            # local dev key alone, never the rest of the developer's .env.
            m = re.search(r"^APP_KEY=.*$", (repo / ".env").read_text(encoding="utf-8"), re.M) if (repo / ".env").exists() else None
            (path / ".env").write_text(f"APP_ENV=testing\n{m.group(0) if m else ''}\n", encoding="utf-8")
        trees[name] = path
    return trees


def remove_worktrees(trees: dict[str, Path]) -> None:
    for name, path in trees.items():
        repo = REPOS[name][0]
        for d in LINKED_DIRS.get(name, []):
            link = path / d
            if link.exists():
                os.rmdir(link)  # removes the junction only, never the target's contents
        git(repo, "worktree", "remove", "--force", str(path), check=False)
        shutil.rmtree(path, ignore_errors=True)


# ---- Claude ----------------------------------------------------------------------

def memory_block(memories: list[dict]) -> str:
    """What the agent learned before, as the prompt shows it (newest first, from the server)."""
    if not memories:
        return "(nothing yet: this is the first thing you will remember)"
    return "\n".join(f"- [#{m.get('id')}] {m.get('title')}"
                     + (f"  (about: {m['signature']})" if m.get("signature") else "")
                     + f"\n  {str(m.get('body') or '').strip()}" for m in memories)


def is_fix(job: dict) -> bool:
    """Only a job the owner approved with "Fix it" may change code (the server sets this on his tap)."""
    return (job.get("context") or {}).get("kind") == "fix"


FIX_RULES = """RULES
1. Find the root cause first. If the code is right and the problem is configuration, the exchange or the
   customer (a key permission, a coin setting, a deposit), change NO code: say exactly what Christian should do.
2. If the code is wrong: make the smallest correct fix, add or update a test, run the relevant tests
   (API: php vendor/bin/phpunit tests/Feature/<File>.php; engine: cd trading-flask && python -m pytest tests -q;
   frontend: npm run build), and commit in the worktree you changed with a clear message. Do not push.
3. Both GitHub repos are PUBLIC. Code, tests, commit messages and the PR title/body must NEVER contain a
   customer's name, email, account name, balance, a dollar figure from production, an API key or a secret.
   Use made-up fixtures in tests.
4. Never edit .env files, deploy scripts or credentials.

FINISH with exactly one fenced json block, nothing after it:
```json
{"summary": "...", "changed": true, "pr_title": "...", "pr_body": "...",
 "memory": {"title": "...", "body": "...", "replaces_id": null}}
```
summary: plain words for Christian (private Telegram, names allowed): what was wrong, what you changed or what he
should do, and how sure you are. pr_title / pr_body: public and technical, no private data; empty when changed is false.
"""

INVESTIGATE_RULES = """RULES
1. INVESTIGATE ONLY. Do not change, create or commit any file: you have no tools for it. Christian decides
   whether a fix is written; this overrides any "fix it" in the task above.
2. Find the root cause. If the code is right and the problem is configuration, the exchange or the customer
   (a key permission, a coin setting, a deposit), say exactly what Christian should do and leave plan empty.
3. If the code is wrong, describe the smallest correct fix in plan: which files, what changes, which test, any risk.

FINISH with exactly one fenced json block, nothing after it:
```json
{"summary": "...", "plan": "...", "memory": {"title": "...", "body": "...", "replaces_id": null}}
```
summary: plain words for Christian (private Telegram, names allowed), under 1500 characters: what is wrong, why, and
how sure you are. plan: the code change you propose, plain words, under 900 characters; "" when no code should change.
"""


def build_prompt(job: dict, trees: dict[str, Path]) -> str:
    auto = job.get("source") == "auto"
    ctx = dict(job.get("context") or {})
    approved = ""
    if is_fix(job):
        approved = (f"\nCHRISTIAN APPROVED THIS FIX. Make this change and nothing beyond it:\n{ctx.pop('plan', '')}\n\n"
                    f"WHAT YOU FOUND EARLIER (job #{ctx.get('from_job')})\n{ctx.pop('findings', '')}\n")
    rules = FIX_RULES if is_fix(job) else INVESTIGATE_RULES
    return f"""You are the developer agent for Pixel Alpha, working headless on Christian's PC.
Job #{job['id']} came from the private error bot{' and was started AUTOMATICALLY on a new kind of error: nobody asked yet, so be brief and lead with the verdict' if auto else ''}.

TASK
{job['prompt']}
{approved}
CONTEXT (from the bot): {json.dumps(ctx)}

WHERE
- {trees['web']}: the React frontend, the trading engine (trading-flask/binance_abcd) and pixel-telegram.
  Read its CLAUDE.md first: it is the project's rulebook.
- {trees['api']}: the Laravel API (sinegutrade-api).
Both are fresh git worktrees on branch devbot/job-{job['id']}, made from main.

YOUR MEMORY (what you learned on earlier jobs; Christian can read and edit it on Admin → Error Bot)
{memory_block(job.get('memories') or [])}
Check it first: if a note already explains this problem, confirm it against the live data and answer from it.

DATA
The `pixel` MCP tools read LIVE production data (signal log, accounts, assets, invoices), read-only.
Use them to investigate (start with the guide tool). You cannot change production: no deploy, no SSH, no server writes.

{rules}memory: what is worth knowing NEXT time a problem like this appears: the cause, how to recognise it, and what fixes
it, in a few plain sentences (no secrets, no API keys). Set replaces_id to a note's # to update that note instead of
adding a near-copy. Use null for memory when you learned nothing new.
"""


def run_claude(prompt: str, trees: dict[str, Path], may_edit: bool = False) -> str:
    exe = shutil.which("claude")
    if not exe:
        raise RuntimeError("Claude Code (claude) is not installed on this PC.")
    cmd = [exe, "-p", "--output-format", "json", "--permission-mode", "acceptEdits" if may_edit else "default", "--model", MODEL,
           "--add-dir", str(trees["api"])]
    if MCP_KEY:
        mcp = WORK / "mcp.json"  # outside every repo: it holds the connector key
        mcp.write_text(json.dumps({"mcpServers": {"pixel": {
            "type": "http", "url": f"{API}/mcp", "headers": {"X-Api-Key": MCP_KEY}}}}), encoding="utf-8")
        cmd += ["--mcp-config", str(mcp)]
    cmd += ["--allowedTools", *(ALLOWED_TOOLS if may_edit else INVESTIGATE_TOOLS),
            "--disallowedTools", *DISALLOWED_TOOLS, *([] if may_edit else WRITE_TOOLS)]
    if not may_edit:
        # Ignore the PC's own Claude settings: they may allow any shell command. CLAUDE.md still loads.
        cmd += ["--setting-sources", "local"]
    # Subscription, not an API key: a key in the environment would bill per token.
    env = {k: v for k, v in os.environ.items() if k not in ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN")}
    r = subprocess.run(cmd, input=prompt, cwd=str(trees["web"]), env=env, capture_output=True, text=True,
                       encoding="utf-8", errors="replace", timeout=CLAUDE_TIMEOUT)
    try:
        payload = json.loads(r.stdout)
    except json.JSONDecodeError:
        raise RuntimeError(f"Claude Code did not answer properly: {(r.stderr or r.stdout).strip()[:500]}")
    if payload.get("is_error"):
        raise RuntimeError(f"Claude Code stopped: {str(payload.get('result') or payload.get('subtype'))[:500]}")
    return str(payload.get("result") or "")


def parse_verdict(text: str) -> dict:
    """The last ```json block of the answer; the raw text as the summary if there is none."""
    blocks = re.findall(r"```json\s*(.*?)\s*```", text, re.S)
    for raw in reversed(blocks):
        try:
            v = json.loads(raw)
            if isinstance(v, dict) and "summary" in v:
                return {"summary": str(v.get("summary") or ""), "changed": bool(v.get("changed")),
                        "pr_title": str(v.get("pr_title") or "").strip(), "pr_body": str(v.get("pr_body") or "").strip(),
                        "plan": str(v.get("plan") or "").strip(),
                        "memory": _memory(v.get("memory"))}
        except json.JSONDecodeError:
            continue
    return {"summary": text.strip()[:3000] or "The agent gave no summary.", "changed": False, "pr_title": "",
            "pr_body": "", "plan": "", "memory": None}


def _memory(m: object) -> dict | None:
    """A usable memory note, or None (missing, empty, malformed)."""
    if not isinstance(m, dict):
        return None
    title, body = str(m.get("title") or "").strip(), str(m.get("body") or "").strip()
    if not title or not body:
        return None
    rid = m.get("replaces_id")
    return {"title": title[:200], "body": body[:6000], "replaces_id": int(rid) if isinstance(rid, int) else None}


def find_private(text: str, strings: list[str]) -> list[str]:
    low = text.lower()
    return sorted({s for s in strings if s and s.lower() in low})


# ---- publishing ------------------------------------------------------------------

def open_pull_request(name: str, path: Path, branch: str, title: str, body: str) -> dict:
    slug = REPOS[name][1]
    git(path, "push", "-u", "origin", branch)
    gh = gh_path()
    if gh:
        body_file = WORK / f"pr-body-{name}.md"
        body_file.write_text(body, encoding="utf-8")
        r = subprocess.run([gh, "pr", "create", "--repo", slug, "--base", "main", "--head", branch,
                            "--title", title, "--body-file", str(body_file)],
                           capture_output=True, text=True, encoding="utf-8", errors="replace")
        url = (r.stdout or "").strip().splitlines()[-1:] or [""]
        if r.returncode == 0 and url[0].startswith("https://github.com/"):
            return {"label": f"Pull request ({name})", "url": url[0]}
        log(f"gh pr create failed: {(r.stderr or '').strip()[:300]}")
    q = urllib.parse.urlencode({"quick_pull": "1", "title": title, "body": body[:1500]})
    return {"label": f"Open the pull request ({name})", "url": f"https://github.com/{slug}/compare/main...{branch}?{q}"}


# ---- pull requests it opened: tell the bot when one is merged ----------------------

PRS_FILE = WORK / "prs.json"
MERGE_CHECK_SECONDS = int(ENV.get("DEV_AGENT_MERGE_CHECK_SECONDS", "300"))  # GitHub allows 60 anonymous calls/h
TRACK_DAYS = 14


def _load_prs() -> list[dict]:
    try:
        return json.loads(PRS_FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return []


def _save_prs(prs: list[dict]) -> None:
    WORK.mkdir(parents=True, exist_ok=True)
    PRS_FILE.write_text(json.dumps(prs, indent=1), encoding="utf-8")


def track_pr(name: str, branch: str, job_id: int) -> None:
    prs = [p for p in _load_prs() if not (p["repo"] == name and p["branch"] == branch)]
    prs.append({"repo": name, "slug": REPOS[name][1], "branch": branch, "job_id": job_id, "since": int(time.time())})
    _save_prs(prs)


def github(path: str) -> object | None:
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "pixel-dev-agent/1"}
    gh = gh_path()
    if gh:  # an authenticated token lifts the 60/h anonymous limit
        tok = subprocess.run([gh, "auth", "token"], capture_output=True, text=True).stdout.strip()
        if tok:
            headers["Authorization"] = f"Bearer {tok}"
    try:
        with urllib.request.urlopen(urllib.request.Request(f"https://api.github.com{path}", headers=headers), timeout=20) as r:
            return json.loads(r.read().decode())
    except (urllib.error.URLError, TimeoutError, OSError, json.JSONDecodeError) as e:
        log(f"github {path}: {e}")
        return None


def check_merges() -> None:
    """For each pull request the agent opened: merged → tell the bot (it offers the deploy)."""
    keep: list[dict] = []
    for p in _load_prs():
        if time.time() - p.get("since", 0) > TRACK_DAYS * 86400:
            continue
        owner = p["slug"].split("/")[0]
        pulls = github(f"/repos/{p['slug']}/pulls?state=all&head={owner}:{urllib.parse.quote(p['branch'])}")
        if not isinstance(pulls, list):
            keep.append(p)
            continue
        merged = next((x for x in pulls if x.get("merged_at")), None)
        if merged is None:
            if not pulls or any(x.get("state") == "open" for x in pulls):
                keep.append(p)  # not opened yet (compare link) or still open
            continue  # closed without merging: forget it
        files = github(f"/repos/{p['slug']}/pulls/{merged['number']}/files?per_page=100")
        if not isinstance(files, list):
            keep.append(p)
            continue
        answer = api("POST", "/devbot/agent/merged", {
            "repo": p["repo"], "number": merged["number"], "url": merged["html_url"], "title": merged.get("title") or "",
            "branch": p["branch"], "files": [f.get("filename", "") for f in files], "job_id": p.get("job_id"),
        })
        if answer is None:
            keep.append(p)  # the server did not take it: try again next round
        else:
            log(f"PR {p['slug']}#{merged['number']} merged — deploy offered ({answer.get('targets')})")
    _save_prs(keep)


# ---- deploy (after Christian confirms in Telegram) ---------------------------------

DEPLOY_SCRIPT = REPOS["web"][0] / ".claude" / "deploy_sinegualcrypto.py"
STEP_TIMEOUT = 25 * 60


def deploy_plan(targets: list[str]) -> tuple[list[str], list[list[str]]]:
    """(repos that must be clean + current, deploy-script steps). `full` = backup → website → API → verify."""
    steps: list[list[str]] = []
    if "website" in targets and "api" in targets:
        steps.append(["full"])
    elif "website" in targets:
        steps += [["backup"], ["deploy-dash"], ["verify"]]
    elif "api" in targets:
        steps += [["backup"], ["deploy-api"], ["verify"]]
    if "engine" in targets:
        steps += [["deploy-engine"], ["verify-engine"]]
    if "telegram" in targets:
        steps += [["deploy-telegram"], ["verify-telegram"]]
    repos = []
    if {"website", "engine", "telegram"} & set(targets) or "api" in targets:
        repos.append("web")  # the deploy script lives here
    if "api" in targets:
        repos.append("api")
    return repos, steps


def unsafe_changes(name: str, status: str) -> list[str]:
    """Lines of `git status --porcelain` that a deploy would ship by accident."""
    bad = []
    for line in status.splitlines():
        if not line.strip():
            continue
        path = line[3:].strip().strip('"')
        if not line.startswith("??"):
            bad.append(line)  # a modified tracked file
        elif name == "api" or re.match(r"(src|public|trading-flask|pixel-telegram)/", path):
            bad.append(line)  # an untracked file inside what gets packed
    return bad


def run_deploy(job: dict) -> None:
    job_id = int(job["id"])
    targets = list((job.get("context") or {}).get("targets") or [])
    repos, steps = deploy_plan(targets)
    if not steps:
        finish(job_id, False, "Nothing to deploy for that change.")
        return
    for name in repos:
        repo = REPOS[name][0]
        bad = unsafe_changes(name, git(repo, "status", "--porcelain"))
        if bad:
            finish(job_id, False, f"Not deployed: the {name} repo on the PC has unsaved changes that would go live too:\n"
                   + "\n".join(bad[:10]) + "\nCommit or remove them, then type “deploy”.")
            return
        if git(repo, "rev-parse", "--abbrev-ref", "HEAD").strip() != "main":
            finish(job_id, False, f"Not deployed: the {name} repo on the PC is not on main.")
            return
        r = subprocess.run(["git", "pull", "--ff-only", "-q", "origin", "main"], cwd=str(repo),
                           capture_output=True, text=True, encoding="utf-8", errors="replace")
        if r.returncode != 0:
            finish(job_id, False, f"Not deployed: could not bring the {name} repo up to date with GitHub "
                   f"(local main has commits GitHub does not have, or the pull failed):\n{(r.stderr or r.stdout).strip()[:400]}")
            return

    web = REPOS["web"][0]
    if "website" in targets:
        progress(job_id, "Building the website…")
        r = subprocess.run([shutil.which("npm") or "npm", "run", "build"], cwd=str(web), capture_output=True,
                           text=True, encoding="utf-8", errors="replace", timeout=STEP_TIMEOUT)
        if r.returncode != 0:
            finish(job_id, False, "Not deployed: the website build failed:\n" + (r.stdout + r.stderr).strip()[-1200:])
            return

    done: list[str] = []
    backup = verdicts = None
    for step in steps:
        progress(job_id, f"Running {' '.join(step)}…")
        r = subprocess.run([sys.executable, str(DEPLOY_SCRIPT), *step], cwd=str(web), capture_output=True,
                           text=True, encoding="utf-8", errors="replace", timeout=STEP_TIMEOUT)
        out = (r.stdout or "") + (r.stderr or "")
        backup = (re.findall(r"BACKUP DONE: (\S+)", out) or [backup])[-1]
        verdicts = re.findall(r"RESULT: (\w+)", out) or verdicts
        if r.returncode != 0 or "Traceback" in out or (verdicts and any(v != "HEALTHY" for v in verdicts)):
            finish(job_id, False, f"Deploy stopped at “{' '.join(step)}” after: {', '.join(done) or 'nothing'}.\n"
                   + (f"Backup to restore from: {backup}\n" if backup else "") + out.strip()[-1500:])
            return
        done.append(" ".join(step))
    finish(job_id, True, "Deployed " + ", ".join(targets) + ". Steps: " + ", ".join(done) + "."
           + (f"\nBackup taken: {backup}" if backup else "") + (f"\nChecks: {', '.join(verdicts)}" if verdicts else ""))


def handle(job: dict) -> None:
    if (job.get("context") or {}).get("kind") == "deploy":
        log(f"job #{job['id']}: deploy {job['context'].get('targets')}")
        try:
            run_deploy(job)
        except subprocess.TimeoutExpired:
            finish(int(job["id"]), False, "The deploy took too long and was stopped; check the site and the last backup.")
        except Exception as e:  # noqa: BLE001
            log(traceback.format_exc())
            finish(int(job["id"]), False, f"The deploy hit an error: {str(e)[:800]}")
        return
    job_id = int(job["id"])
    branch = f"devbot/job-{job_id}"
    log(f"job #{job_id}: {job['prompt'][:120]}")
    trees: dict[str, Path] = {}
    fix = is_fix(job)
    try:
        if fix:
            # He approved the fix knowing about the work listed then; different work = ask again.
            warning, folders = work_in_progress()
            if warning and folders != (job["context"].get("folders") or ""):
                finish(job_id, True, "Not started: your unsaved or unpushed work on the PC is not what I showed you before. "
                       "Commit and push first if the fix should build on it.",
                       proposal={"plan": str(job["context"].get("plan") or "")[:4000], "warning": warning[:2000], "folders": folders})
                log(f"job #{job_id}: asked again (work in progress changed)")
                return
        trees = make_worktrees(job_id)
        progress(job_id, "Writing the fix you approved…" if fix
                 else "Investigating (read-only: I will ask before changing any code)…")
        verdict = parse_verdict(run_claude(build_prompt(job, trees), trees, may_edit=fix))
        if not fix:
            proposal = None
            if verdict["plan"]:
                warning, folders = work_in_progress()
                proposal = {"plan": verdict["plan"][:4000], "warning": warning[:2000], "folders": folders}
            finish(job_id, True, verdict["summary"] + ("" if proposal else "\n\nNo code change is needed."),
                   memory=verdict.get("memory"), proposal=proposal)
            log(f"job #{job_id} investigated ({'fix proposed, waiting for the tap' if proposal else 'no code change'})")
            return

        private = (api("GET", "/devbot/agent/private-strings") or {}).get("strings")
        links: list[dict] = []
        notes: list[str] = []
        for name, path in trees.items():
            if git(path, "status", "--porcelain").strip():
                git(path, "add", "-A")
                git(path, "commit", "-q", "-m", verdict["pr_title"] or f"Developer agent job #{job_id}")
            if int(git(path, "rev-list", "--count", f"main..{branch}").strip() or 0) == 0:
                continue
            if private is None:
                notes.append(f"{name}: change kept on branch {branch} on the PC, NOT pushed: the private-data check could not run.")
                continue
            text = outgoing_text(path, branch) + verdict["pr_title"] + verdict["pr_body"]
            hits = find_private(text, private)
            if hits:
                notes.append(f"{name}: NOT pushed: the change mentions private data ({', '.join(hits[:5])}). "
                             f"It is on branch {branch} on the PC.")
                continue
            behind = ahead_of_github(REPOS[name][0])
            if behind:
                notes.append(f"{name}: NOT pushed: your local main is {behind} commit(s) ahead of GitHub, so the pull "
                             f"request would include them. Push main first; the fix is on branch {branch} on the PC.")
                continue
            links.append(open_pull_request(name, path, branch, verdict["pr_title"] or f"Developer agent job #{job_id}",
                                           (verdict["pr_body"] or "") + f"\n\n_Prepared by the Pixel Alpha developer agent (job #{job_id})._"))
            track_pr(name, branch, job_id)  # a merge then offers the deploy in Telegram

        summary = verdict["summary"] + ("\n\n" + "\n".join(notes) if notes else "")
        if not links and not notes:
            summary += "\n\nNo code change was needed."
        finish(job_id, True, summary, links, verdict.get("memory"))
        log(f"job #{job_id} done ({len(links)} link(s))")
    except subprocess.TimeoutExpired:
        finish(job_id, False, f"The agent ran out of time ({CLAUDE_TIMEOUT // 60} min) and stopped.")
    except Exception as e:  # noqa: BLE001 — every failure must reach the DM
        log(traceback.format_exc())
        finish(job_id, False, f"The agent hit an error: {str(e)[:800]}")
    finally:
        if trees:
            remove_worktrees(trees)
            if not fix:  # an investigation leaves nothing behind, not even its empty branch
                for repo, _slug in REPOS.values():
                    git(repo, "branch", "-D", branch, check=False)


def main() -> int:
    if len(KEY) < 24:
        print("DEV_AGENT_KEY is missing: put it in dev-agent/.env (see .env.example).", file=sys.stderr)
        return 2
    once = "--once" in sys.argv
    WORK.mkdir(parents=True, exist_ok=True)
    lock = WORK / "agent.lock"
    try:
        fd = os.open(str(lock), os.O_CREAT | os.O_EXCL | os.O_WRONLY)
        os.write(fd, str(os.getpid()).encode())
        os.close(fd)
    except FileExistsError:
        pid = lock.read_text().strip()
        if pid.isdigit() and _alive(int(pid)):
            print(f"Another agent is already running (pid {pid}).", file=sys.stderr)
            return 1
        lock.write_text(str(os.getpid()))
    log(f"developer agent up — polling {API} every {POLL_SECONDS}s")
    last_merge_check = 0.0
    try:
        while True:
            if time.time() - last_merge_check >= MERGE_CHECK_SECONDS:
                last_merge_check = time.time()
                try:
                    check_merges()
                except Exception:  # noqa: BLE001 — never stop the loop over GitHub
                    log(traceback.format_exc())
            answer = api("POST", "/devbot/agent/claim")
            job = (answer or {}).get("job")
            if job:
                handle(job)
                continue
            if once:
                return 0
            time.sleep(POLL_SECONDS if answer is not None else 30)
    except KeyboardInterrupt:
        return 0
    finally:
        lock.unlink(missing_ok=True)


def _alive(pid: int) -> bool:
    r = subprocess.run(["tasklist", "/FI", f"PID eq {pid}"], capture_output=True, text=True)
    return str(pid) in r.stdout


if __name__ == "__main__":
    sys.exit(main())
