#!/usr/bin/env python3
"""Antigravity Token Stats — Zero-dependency, read-only MCP App server.

Speaks MCP JSON-RPC 2.0 over stdio using Python 3.8+ standard library only.
Scans local Antigravity transcript logs strictly in read-only mode across
Desktop (~/.gemini/antigravity) and IDE (~/.gemini/antigravity-ide).

Maintains a single compact archive file (history.json) inside the plugin's
isolated data directory (--data-dir) so deleted conversations preserve their
cumulative totals, heatmap, monthly bars, 24-hour bins, and model breakdown.
Disk writes occur ONLY when summary numbers actually change.
"""

from __future__ import annotations

import argparse
import collections
import contextlib
import datetime as dt
import io
import json
import os
import pathlib
import re
import sqlite3
import sys
import threading
from typing import Any, Dict, Iterator, List, Optional, Set, Tuple

try:
    import fcntl as _fcntl
except ImportError:
    _fcntl = None  # type: ignore

try:
    import msvcrt as _msvcrt
except ImportError:
    _msvcrt = None  # type: ignore

SERVER_NAME = "antigravity-token-stats"
SERVER_VERSION = "1.0.0"
DEFAULT_PROTOCOL_VERSION = "2025-06-18"
APP_URI = "ui://token-stats/app.html"
ARCHIVE_FILENAME = "history.json"
SYNC_INTERVAL_SECONDS = 30.0

PLUGIN_ROOT = pathlib.Path(__file__).resolve().parent
APP_HTML_PATH = pathlib.Path(
    os.environ.get("TOKEN_STATS_APP_HTML", str(PLUGIN_ROOT / "ui" / "app.html"))
)
DEFAULT_DATA_DIR = (
    pathlib.Path.home()
    / ".gemini"
    / "antigravity"
    / "plugin_data"
    / "antigravity-token-stats"
)

LOCAL_TZ = dt.datetime.now().astimezone().tzinfo or dt.timezone.utc

MODEL_LABELS: Dict[str, str] = {
    "gemini-4-neon-xhigh": "Gemini 4 Neon (XHigh)",
    "gemini-4-neon-high": "Gemini 4 Neon (High)",
    "gemini-4-neon-medium": "Gemini 4 Neon (Medium)",
    "gemini-4-neon-low": "Gemini 4 Neon (Low)",
    "gemini-3-pro-high": "Gemini 3 Pro (High)",
    "gemini-3-pro-low": "Gemini 3 Pro (Low)",
    "gemini-3-flash": "Gemini 3 Flash",
    "gemini-2.5-pro": "Gemini 2.5 Pro",
    "gemini-2.5-flash": "Gemini 2.5 Flash",
}

# Thread-safe in-memory caches and archive state
_STATE_LOCK = threading.RLock()
_DATA_DIR: pathlib.Path = DEFAULT_DATA_DIR
_SUMMARY_DB_CACHE: Dict[str, Tuple[int, int, Dict[str, Dict[str, Any]]]] = {}
_TRANSCRIPT_CACHE: Dict[str, Tuple[int, int, List[Dict[str, Any]]]] = {}
_ARCHIVE_CONVS: Dict[str, Dict[str, Any]] = {}
_ARCHIVE_LOADED: bool = False
_ARCHIVE_DIRTY: bool = False
_LAST_SCAN_FINGERPRINT: Optional[Dict[str, Tuple[int, int]]] = None
_LAST_DB_FINGERPRINT: Optional[Dict[str, Tuple[int, int]]] = None
_LAST_DIAGNOSTICS: Dict[str, Any] = {
    "rootsFound": 0,
    "transcriptFilesFound": 0,
    "parsedLiveCount": 0,
    "schemaWarning": False,
}
_STOP_EVENT = threading.Event()


def get_archive_path() -> pathlib.Path:
    return _DATA_DIR / ARCHIVE_FILENAME


def format_model(raw: Optional[str]) -> str:
    if not raw:
        return "Unknown"
    key = raw.strip()
    if key in MODEL_LABELS:
        return MODEL_LABELS[key]
    parts = key.replace("_", "-").split("-")
    pretty: List[str] = []
    for p in parts:
        pl = p.lower()
        if pl in ("xhigh", "high", "medium", "low"):
            pretty.append("(%s)" % (p.upper() if pl == "xhigh" else p.capitalize()))
        elif pl in ("gpt", "ai", "pro", "flash", "lite", "mini", "nano", "ultra"):
            pretty.append(p.upper() if pl in ("gpt", "ai") else p.capitalize())
        elif p.isdigit() and pretty and re.fullmatch(r"\d+(?:\.\d+)*", pretty[-1]):
            pretty[-1] = "%s.%s" % (pretty[-1], p)
        else:
            pretty.append(p.capitalize() if p.isalpha() else p)
    return " ".join(pretty)


def get_model_context_limit(model_name: str, current_ctx: int) -> int:
    """Return a practical reference context-window size for the given model."""
    m = (model_name or "").lower()
    if "gemini" in m:
        base = 1_000_000
    elif "claude" in m:
        base = 1_000_000 if current_ctx > 200_000 else 200_000
    elif "gpt-4.1" in m:
        base = 1_000_000
    elif "gpt-5" in m:
        base = 400_000
    elif "gpt-4o" in m or "gpt-4" in m:
        base = 128_000
    elif re.search(r"\bo[134]\b", m):
        base = 200_000
    else:
        base = 1_000_000
    return max(base, current_ctx)


def fmt_short_en(n: int) -> str:
    sign = "-" if n < 0 else ""
    v = abs(int(n))
    if v >= 1_000_000_000:
        return "%s%.2fB" % (sign, v / 1_000_000_000)
    if v >= 1_000_000:
        return "%s%.2fM" % (sign, v / 1_000_000)
    if v >= 1_000:
        return "%s%.1fK" % (sign, v / 1_000)
    return "%s%s" % (sign, format(v, ","))


def parse_iso(ts: Optional[str]) -> Optional[dt.datetime]:
    """Python 3.8+ compatible ISO-8601 timestamp parser."""
    if not ts or not isinstance(ts, str):
        return None
    s = ts.strip()
    if s.endswith("Z"):
        s = s[:-1] + "+00:00"
    # Normalize fractional seconds to exactly 6 digits for Python 3.8-3.10 compatibility
    s = re.sub(
        r"\.(\d+)",
        lambda m: "." + (m.group(1)[:6]).ljust(6, "0"),
        s,
        count=1,
    )
    try:
        parsed = dt.datetime.fromisoformat(s)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=dt.timezone.utc)
        return parsed.astimezone(LOCAL_TZ)
    except Exception:
        return None


def default_roots() -> List[Tuple[str, pathlib.Path]]:
    home = pathlib.Path.home()
    candidates: List[Tuple[str, pathlib.Path]] = [
        ("Desktop", home / ".gemini" / "antigravity"),
        ("IDE", home / ".gemini" / "antigravity-ide"),
    ]
    extra_env = os.environ.get("ANTIGRAVITY_TOKEN_STATS_DIRS", "").strip()
    if extra_env:
        for idx, raw in enumerate(extra_env.split(os.pathsep), 1):
            raw = raw.strip()
            if raw:
                candidates.append(("Extra%d" % idx, pathlib.Path(raw).expanduser()))

    roots: List[Tuple[str, pathlib.Path]] = []
    seen: Set[pathlib.Path] = set()
    for label, p in candidates:
        if not p.exists():
            continue
        try:
            rp = p.resolve()
        except OSError:
            rp = p
        if rp not in seen:
            roots.append((label, p))
            seen.add(rp)
    return roots


@contextlib.contextmanager
def _archive_file_lock(path: pathlib.Path) -> Iterator[None]:
    """Best-effort cross-process lock (stdlib fcntl on POSIX, msvcrt on Windows)."""
    lock_path = path.parent / ".history.lock"
    fh = None
    locked = False
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        fh = open(lock_path, "a+b")
        if _fcntl is not None:
            _fcntl.flock(fh.fileno(), _fcntl.LOCK_EX)
            locked = True
        elif _msvcrt is not None:
            fh.seek(0)
            _msvcrt.locking(fh.fileno(), _msvcrt.LK_LOCK, 1)
            locked = True
    except OSError:
        pass
    try:
        yield
    finally:
        if fh is not None:
            try:
                if locked:
                    if _fcntl is not None:
                        _fcntl.flock(fh.fileno(), _fcntl.LOCK_UN)
                    elif _msvcrt is not None:
                        fh.seek(0)
                        _msvcrt.locking(fh.fileno(), _msvcrt.LK_UNLCK, 1)
            except OSError:
                pass
            try:
                fh.close()
            except OSError:
                pass


def _merge_bucket_maps(
    old_map: Dict[str, Dict[str, int]], new_map: Dict[str, Dict[str, int]]
) -> Dict[str, Dict[str, int]]:
    """Monotonic per-key merge: preserves rotated-out keys and keeps higher totals."""
    merged: Dict[str, Dict[str, int]] = {}
    all_keys = set(old_map.keys()) | set(new_map.keys())
    for k in sorted(all_keys):
        ov = old_map.get(k)
        nv = new_map.get(k)
        if ov is None and nv is not None:
            merged[k] = dict(nv)
        elif nv is None and ov is not None:
            merged[k] = dict(ov)
        elif ov is not None and nv is not None:
            if (int(nv.get("total", 0)), int(nv.get("calls", 0))) >= (
                int(ov.get("total", 0)),
                int(ov.get("calls", 0)),
            ):
                merged[k] = dict(nv)
            else:
                merged[k] = dict(ov)
    return merged


def _merge_conv_record(old: Dict[str, Any], new: Dict[str, Any]) -> Dict[str, Any]:
    """Monotonically merge a conversation record so log rotation/truncation never shrinks totals."""
    old_hourly = old.get("hourly") or {}
    new_hourly = new.get("hourly") or {}
    merged_hourly = _merge_bucket_maps(old_hourly, new_hourly)

    old_models = old.get("models") or {}
    new_models = new.get("models") or {}
    merged_models = _merge_bucket_maps(old_models, new_models)

    # Decide which snapshot has fresher live metadata
    new_is_fresher = (
        float(new.get("lastTsEpoch", 0.0)),
        int(new.get("stepCount", 0)),
    ) >= (
        float(old.get("lastTsEpoch", 0.0)),
        int(old.get("stepCount", 0)),
    )
    base = dict(new if new_is_fresher else old)

    # Recompute monotonic totals from merged hourly buckets when rotation preserved extra history
    h_in = sum(int(v.get("input", 0)) for v in merged_hourly.values())
    h_cache = sum(int(v.get("cache", 0)) for v in merged_hourly.values())
    h_out = sum(int(v.get("output", 0)) for v in merged_hourly.values())
    h_calls = sum(int(v.get("calls", 0)) for v in merged_hourly.values())
    h_total = h_in + h_cache + h_out

    raw_best_total = max(int(old.get("totalTokens", 0)), int(new.get("totalTokens", 0)))
    if h_total >= raw_best_total and h_total > 0:
        base["inputTokens"] = h_in
        base["cacheReadTokens"] = h_cache
        base["outputTokens"] = h_out
        base["totalTokens"] = h_total
        base["netTokens"] = h_in + h_out
        base["stepCount"] = max(h_calls, int(old.get("stepCount", 0)), int(new.get("stepCount", 0)))
    elif int(old.get("totalTokens", 0)) > int(new.get("totalTokens", 0)):
        # Truncated log had smaller total than archive: keep archive totals intact
        for field in (
            "inputTokens",
            "cacheReadTokens",
            "outputTokens",
            "totalTokens",
            "netTokens",
            "stepCount",
        ):
            base[field] = old.get(field, base.get(field, 0))

    base["peakCtx"] = max(int(old.get("peakCtx", 0)), int(new.get("peakCtx", 0)))
    base["compacted"] = bool(old.get("compacted") or new.get("compacted"))
    base["hourly"] = merged_hourly
    base["models"] = merged_models
    if not base.get("title") or base["title"].startswith("Session "):
        if old.get("title") and not str(old["title"]).startswith("Session "):
            base["title"] = old["title"]
    return base


def _read_archive_from_disk() -> Dict[str, Dict[str, Any]]:
    path = get_archive_path()
    if not path.exists():
        return {}
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
        convs = raw.get("conversations")
        if isinstance(convs, dict):
            return convs
    except Exception:
        pass
    return {}


def _ensure_archive_loaded() -> None:
    global _ARCHIVE_LOADED, _ARCHIVE_CONVS
    if _ARCHIVE_LOADED:
        return
    _ARCHIVE_LOADED = True
    _ARCHIVE_CONVS = _read_archive_from_disk()


def _save_archive_atomic(now_str: str) -> bool:
    """Lock, merge with any concurrent writer on disk, then atomically replace history.json.

    Returns True only when the atomic replacement actually succeeded on disk.
    """
    path = get_archive_path()
    tmp_path = path.with_suffix(".json.%d.tmp" % os.getpid())
    try:
        with _archive_file_lock(path):
            disk_convs = _read_archive_from_disk()
            for cid, drec in disk_convs.items():
                cur = _ARCHIVE_CONVS.get(cid)
                if cur is None:
                    _ARCHIVE_CONVS[cid] = drec
                elif cur != drec:
                    _ARCHIVE_CONVS[cid] = _merge_conv_record(drec, cur)

            payload = {
                "version": 1,
                "updatedAt": now_str,
                "conversations": _ARCHIVE_CONVS,
            }
            tmp_path.write_text(
                json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
                encoding="utf-8",
            )
            os.replace(str(tmp_path), str(path))
            return True
    except OSError:
        try:
            if tmp_path.exists():
                tmp_path.unlink()
        except OSError:
            pass
        return False


def load_summary_metadata(root: pathlib.Path) -> Dict[str, Dict[str, Any]]:
    """Read conversation titles & parent links strictly read-only with mtime cache."""
    db_path = root / "conversation_summaries.db"
    if not db_path.exists():
        return {}
    try:
        st = db_path.stat()
    except OSError:
        return {}

    key = str(db_path)
    cached = _SUMMARY_DB_CACHE.get(key)
    if cached and cached[0] == st.st_mtime_ns and cached[1] == st.st_size:
        return cached[2]

    meta: Dict[str, Dict[str, Any]] = {}
    try:
        uri = "%s?mode=ro" % db_path.resolve().as_uri()
        con = sqlite3.connect(uri, uri=True, timeout=0.5)
        try:
            cur = con.execute(
                "SELECT conversation_id, title, parent_conversation_id, nesting_depth "
                "FROM conversation_summaries"
            )
            for cid, title, parent_id, depth in cur.fetchall():
                meta[cid] = {
                    "title": (title or "").strip(),
                    "parent_id": (parent_id or "").strip(),
                    "depth": int(depth or 0),
                }
        except Exception:
            pass
        try:
            for cid, parent_id in con.execute(
                "SELECT conversation_id, parent_id FROM conversation_parents"
            ).fetchall():
                if cid in meta:
                    if parent_id and not meta[cid]["parent_id"]:
                        meta[cid]["parent_id"] = str(parent_id).strip()
                else:
                    meta[cid] = {
                        "title": "",
                        "parent_id": str(parent_id or "").strip(),
                        "depth": 1,
                    }
        except Exception:
            pass
        con.close()
    except Exception:
        return meta

    _SUMMARY_DB_CACHE[key] = (st.st_mtime_ns, st.st_size, meta)
    return meta


def parse_transcript_fast(tx: pathlib.Path) -> List[Dict[str, Any]]:
    """Parse only PLANNER_RESPONSE token records from a transcript with mtime cache."""
    try:
        st = tx.stat()
    except OSError:
        return []

    key = str(tx)
    cached = _TRANSCRIPT_CACHE.get(key)
    if cached and cached[0] == st.st_mtime_ns and cached[1] == st.st_size:
        return cached[2]

    records: List[Dict[str, Any]] = []
    try:
        with tx.open("r", encoding="utf-8", errors="replace") as fh:
            for line in fh:
                if '"PLANNER_RESPONSE"' not in line:
                    continue
                if (
                    '"input_tokens"' not in line
                    and '"output_tokens"' not in line
                    and '"cache_read_tokens"' not in line
                ):
                    continue
                try:
                    obj = json.loads(line)
                except Exception:
                    continue
                if not isinstance(obj, dict) or obj.get("type") != "PLANNER_RESPONSE":
                    continue

                in_tok = obj.get("input_tokens")
                out_tok = obj.get("output_tokens")
                cache_tok = obj.get("cache_read_tokens")
                if in_tok is None and out_tok is None and cache_tok is None:
                    continue

                try:
                    in_tok = max(0, int(in_tok or 0))
                    out_tok = max(0, int(out_tok or 0))
                    cache_tok = max(0, int(cache_tok or 0))
                except (TypeError, ValueError):
                    continue
                step_idx = obj.get("step_index")
                ts_raw = obj.get("created_at") or ""
                ts = parse_iso(ts_raw)
                records.append(
                    {
                        "step_index": int(step_idx) if isinstance(step_idx, int) else -1,
                        "ts_raw": ts_raw,
                        "ts": ts,
                        "date": ts.strftime("%Y-%m-%d") if ts else "",
                        "month": ts.strftime("%Y-%m") if ts else "",
                        "hour": ts.hour if ts else -1,
                        "model": obj.get("model") or "",
                        "input_tokens": in_tok,
                        "cache_read_tokens": cache_tok,
                        "output_tokens": out_tok,
                        "context_tokens": in_tok + cache_tok,
                        "total_tokens": in_tok + cache_tok + out_tok,
                        "net_tokens": in_tok + out_tok,
                    }
                )
    except OSError:
        return []

    _TRANSCRIPT_CACHE[key] = (st.st_mtime_ns, st.st_size, records)
    return records


def _scan_fingerprints(
    roots: List[Tuple[str, pathlib.Path]],
) -> Tuple[Dict[str, Tuple[int, int]], Dict[str, Tuple[int, int]]]:
    """Ultra-light stat()-only scan of transcript files and summary DBs (<0.2 ms)."""
    tx_fp: Dict[str, Tuple[int, int]] = {}
    db_fp: Dict[str, Tuple[int, int]] = {}
    for _, root in roots:
        db_path = root / "conversation_summaries.db"
        if db_path.exists():
            try:
                st = db_path.stat()
                db_fp[str(db_path)] = (st.st_mtime_ns, st.st_size)
            except OSError:
                pass
        brain_dir = root / "brain"
        if not brain_dir.exists() or not brain_dir.is_dir():
            continue
        try:
            with os.scandir(brain_dir) as it:
                for de in it:
                    if not de.is_dir():
                        continue
                    tx_path = os.path.join(
                        de.path, ".system_generated", "logs", "transcript.jsonl"
                    )
                    try:
                        st = os.stat(tx_path)
                        tx_fp[tx_path] = (st.st_mtime_ns, st.st_size)
                    except OSError:
                        pass
        except OSError:
            pass
    return tx_fp, db_fp


def _build_archive_record(live: Dict[str, Any]) -> Dict[str, Any]:
    """Convert a live conversation into a compact, self-contained archive summary."""
    models: Dict[str, Dict[str, int]] = {}
    hourly: Dict[str, Dict[str, int]] = {}

    for s in live["steps"]:
        in_t = s["input_tokens"]
        cache_t = s["cache_read_tokens"]
        out_t = s["output_tokens"]
        tot_t = s["total_tokens"]
        net_t = s["net_tokens"]

        m_label = format_model(s["model"])
        mm = models.setdefault(
            m_label,
            {"total": 0, "input": 0, "cache": 0, "output": 0, "net": 0, "calls": 0},
        )
        mm["total"] += tot_t
        mm["input"] += in_t
        mm["cache"] += cache_t
        mm["output"] += out_t
        mm["net"] += net_t
        mm["calls"] += 1

        d_str = s["date"]
        h = s.get("hour", -1)
        if d_str:
            h_safe = h if 0 <= h <= 23 else 0
            h_key = "%sT%02d" % (d_str, h_safe)
            hm = hourly.setdefault(
                h_key,
                {"total": 0, "input": 0, "cache": 0, "output": 0, "net": 0, "calls": 0},
            )
            hm["total"] += tot_t
            hm["input"] += in_t
            hm["cache"] += cache_t
            hm["output"] += out_t
            hm["net"] += net_t
            hm["calls"] += 1

    last_ts = live["lastTs"]
    return {
        "id": live["id"],
        "shortId": live["shortId"],
        "title": live["title"],
        "isSubagent": live["isSubagent"],
        "source": live["source"],
        "model": live["model"],
        "stepCount": live["stepCount"],
        "inputTokens": live["inputTokens"],
        "cacheReadTokens": live["cacheReadTokens"],
        "outputTokens": live["outputTokens"],
        "totalTokens": live["totalTokens"],
        "netTokens": live["netTokens"],
        "currentCtx": live["currentCtx"],
        "lastInput": live["lastInput"],
        "lastCache": live["lastCache"],
        "lastOutput": live["lastOutput"],
        "peakCtx": live["peakCtx"],
        "compacted": live["compacted"],
        "lastTs": live["lastTsStr"],
        "lastTsEpoch": round(last_ts.timestamp(), 3) if last_ts else 0.0,
        "lastDate": live["lastDate"],
        "lastMonth": live["lastMonth"],
        "models": models,
        "hourly": hourly,
    }


def _collect_live_conversations(
    roots: List[Tuple[str, pathlib.Path]],
) -> Dict[str, Dict[str, Any]]:
    convs: Dict[str, Dict[str, Any]] = {}
    live_tx_keys: Set[str] = set()

    for label, root in roots:
        meta_map = load_summary_metadata(root)
        brain_dir = root / "brain"
        if not brain_dir.exists() or not brain_dir.is_dir():
            continue

        try:
            entries = list(brain_dir.iterdir())
        except OSError:
            continue

        for conv_dir in entries:
            if not conv_dir.is_dir():
                continue
            tx = conv_dir / ".system_generated" / "logs" / "transcript.jsonl"
            if not tx.exists() or not tx.is_file():
                continue

            live_tx_keys.add(str(tx))
            cid = conv_dir.name
            entry = convs.setdefault(
                cid,
                {
                    "id": cid,
                    "sources": set(),
                    "title": "",
                    "is_subagent": False,
                    "steps": {},
                    "mtime": 0.0,
                    "paths": [],
                },
            )
            entry["sources"].add(label)
            entry["paths"].append(tx)
            try:
                entry["mtime"] = max(entry["mtime"], tx.stat().st_mtime)
            except OSError:
                pass

            m = meta_map.get(cid)
            if m:
                if m["title"] and not entry["title"]:
                    entry["title"] = m["title"]
                if m["parent_id"] or m["depth"] > 0:
                    entry["is_subagent"] = True

            for rec in parse_transcript_fast(tx):
                dedup_key = (
                    rec["step_index"],
                    rec["ts_raw"],
                    rec["input_tokens"],
                    rec["cache_read_tokens"],
                    rec["output_tokens"],
                )
                if dedup_key not in entry["steps"]:
                    entry["steps"][dedup_key] = rec

    stale_keys = [k for k in list(_TRANSCRIPT_CACHE.keys()) if k not in live_tx_keys]
    for k in stale_keys:
        _TRANSCRIPT_CACHE.pop(k, None)

    finalized: Dict[str, Dict[str, Any]] = {}
    for cid, entry in convs.items():
        steps = sorted(
            entry["steps"].values(),
            key=lambda s: (
                s["step_index"],
                s["ts"].timestamp() if s["ts"] else 0.0,
            ),
        )
        if not steps:
            continue

        sum_in = sum(s["input_tokens"] for s in steps)
        sum_cache = sum(s["cache_read_tokens"] for s in steps)
        sum_out = sum(s["output_tokens"] for s in steps)
        peak_ctx = max(s["context_tokens"] for s in steps)
        last_step = steps[-1]
        last_ts = last_step["ts"]

        finalized[cid] = {
            "id": cid,
            "shortId": cid[:8],
            "title": entry["title"] or ("Session %s" % cid[:8]),
            "isSubagent": entry["is_subagent"],
            "source": "+".join(sorted(entry["sources"])),
            "paths": entry["paths"],
            "steps": steps,
            "stepCount": len(steps),
            "inputTokens": sum_in,
            "cacheReadTokens": sum_cache,
            "outputTokens": sum_out,
            "totalTokens": sum_in + sum_cache + sum_out,
            "netTokens": sum_in + sum_out,
            "currentCtx": last_step["context_tokens"],
            "lastInput": last_step["input_tokens"],
            "lastCache": last_step["cache_read_tokens"],
            "lastOutput": last_step["output_tokens"],
            "peakCtx": peak_ctx,
            "compacted": peak_ctx > last_step["context_tokens"] * 1.3
            and peak_ctx > 20_000,
            "model": format_model(last_step["model"]),
            "lastTs": last_ts,
            "lastTsStr": last_ts.strftime("%Y-%m-%d %H:%M") if last_ts else "",
            "lastDate": last_ts.strftime("%Y-%m-%d") if last_ts else "",
            "lastMonth": last_ts.strftime("%Y-%m") if last_ts else "",
            "mtime": entry["mtime"],
        }
    return finalized


def sync_all_conversations(
    skip_if_unchanged: bool = False,
) -> Tuple[Dict[str, Dict[str, Any]], Dict[str, Dict[str, Any]], bool]:
    """Sync live logs with the single-file archive.

    Writes disk ONLY when changed or retrying a previous failed write.
    Uses monotonic merging so log rotation/truncation never shrinks totals.
    """
    global _LAST_SCAN_FINGERPRINT, _LAST_DB_FINGERPRINT, _ARCHIVE_DIRTY, _LAST_DIAGNOSTICS
    with _STATE_LOCK:
        _ensure_archive_loaded()
        roots = default_roots()
        tx_fp, db_fp = _scan_fingerprints(roots)

        if (
            skip_if_unchanged
            and not _ARCHIVE_DIRTY
            and _LAST_SCAN_FINGERPRINT is not None
            and tx_fp == _LAST_SCAN_FINGERPRINT
            and db_fp == _LAST_DB_FINGERPRINT
            and get_archive_path().exists()
        ):
            return _ARCHIVE_CONVS, {}, False

        live_convs = _collect_live_conversations(roots)
        _LAST_SCAN_FINGERPRINT = tx_fp
        _LAST_DB_FINGERPRINT = db_fp
        _LAST_DIAGNOSTICS = {
            "rootsFound": len(roots),
            "transcriptFilesFound": len(tx_fp),
            "parsedLiveCount": len(live_convs),
            "schemaWarning": len(tx_fp) > 0 and len(live_convs) == 0,
        }

        for cid, live in live_convs.items():
            rec = _build_archive_record(live)
            old = _ARCHIVE_CONVS.get(cid)
            if old is None:
                _ARCHIVE_CONVS[cid] = rec
                _ARCHIVE_DIRTY = True
            else:
                merged_rec = _merge_conv_record(old, rec)
                if merged_rec != old:
                    _ARCHIVE_CONVS[cid] = merged_rec
                    _ARCHIVE_DIRTY = True

        wrote = False
        need_write = _ARCHIVE_DIRTY or (
            bool(_ARCHIVE_CONVS) and not get_archive_path().exists()
        )
        if need_write:
            now_str = dt.datetime.now(LOCAL_TZ).strftime("%Y-%m-%d %H:%M:%S")
            if _save_archive_atomic(now_str):
                _ARCHIVE_DIRTY = False
                wrote = True
            else:
                # Keep _ARCHIVE_DIRTY = True so the next refresh/tick retries persistence
                _ARCHIVE_DIRTY = True

        merged: Dict[str, Dict[str, Any]] = {}
        for cid, rec in _ARCHIVE_CONVS.items():
            item = dict(rec)
            item["archived"] = cid not in live_convs
            merged[cid] = item

        return merged, live_convs, wrote


def select_conversation(
    records: Dict[str, Dict[str, Any]], conv_id: Optional[str] = None
) -> Optional[Dict[str, Any]]:
    if not records:
        return None
    if conv_id:
        if conv_id in records:
            return records[conv_id]
        matches = [c for cid, c in records.items() if cid.startswith(conv_id)]
        if matches:
            matches.sort(key=lambda c: c.get("lastTsEpoch", 0.0), reverse=True)
            return matches[0]
    ordered = sorted(
        records.values(),
        key=lambda c: (not c.get("archived", False), c.get("lastTsEpoch", 0.0)),
        reverse=True,
    )
    for c in ordered:
        if not c.get("isSubagent"):
            return c
    return ordered[0]


def build_dashboard_payload(conv_id: Optional[str] = None) -> Dict[str, Any]:
    now = dt.datetime.now(LOCAL_TZ)
    today_str = now.strftime("%Y-%m-%d")
    this_month_str = now.strftime("%Y-%m")

    records, _, _ = sync_all_conversations(skip_if_unchanged=False)
    current = select_conversation(records, conv_id)

    total_in = 0
    total_cache = 0
    total_out = 0
    total_calls = 0

    daily_map: Dict[str, Dict[str, Any]] = {}
    monthly_map: Dict[str, Dict[str, Any]] = {}
    model_map: Dict[str, Dict[str, int]] = {}
    years_set: Set[int] = {now.year}

    peak_ctx_val = 0
    peak_ctx_conv: Optional[Dict[str, Any]] = None

    for cid, c in records.items():
        total_in += c["inputTokens"]
        total_cache += c["cacheReadTokens"]
        total_out += c["outputTokens"]
        total_calls += c["stepCount"]

        if c["peakCtx"] > peak_ctx_val:
            peak_ctx_val = c["peakCtx"]
            peak_ctx_conv = c

        for m_label, mm_src in (c.get("models") or {}).items():
            mm = model_map.setdefault(
                m_label,
                {"total": 0, "input": 0, "cache": 0, "output": 0, "net": 0, "calls": 0},
            )
            mm["total"] += mm_src["total"]
            mm["input"] += mm_src["input"]
            mm["cache"] += mm_src["cache"]
            mm["output"] += mm_src["output"]
            mm["net"] += mm_src["net"]
            mm["calls"] += mm_src["calls"]

        for h_key, hm in (c.get("hourly") or {}).items():
            if len(h_key) < 10:
                continue
            d_str = h_key[:10]
            mo_str = h_key[:7]
            try:
                years_set.add(int(d_str[:4]))
            except ValueError:
                pass

            dm = daily_map.setdefault(
                d_str,
                {
                    "date": d_str,
                    "total": 0,
                    "input": 0,
                    "cache": 0,
                    "output": 0,
                    "net": 0,
                    "calls": 0,
                    "convs": set(),
                },
            )
            dm["total"] += hm["total"]
            dm["input"] += hm["input"]
            dm["cache"] += hm["cache"]
            dm["output"] += hm["output"]
            dm["net"] += hm["net"]
            dm["calls"] += hm["calls"]
            dm["convs"].add(cid)

            mom = monthly_map.setdefault(
                mo_str,
                {
                    "month": mo_str,
                    "total": 0,
                    "input": 0,
                    "cache": 0,
                    "output": 0,
                    "net": 0,
                    "calls": 0,
                    "convs": set(),
                    "days": set(),
                },
            )
            mom["total"] += hm["total"]
            mom["input"] += hm["input"]
            mom["cache"] += hm["cache"]
            mom["output"] += hm["output"]
            mom["net"] += hm["net"]
            mom["calls"] += hm["calls"]
            mom["convs"].add(cid)
            mom["days"].add(d_str)

    grand_total = total_in + total_cache + total_out
    grand_net = total_in + total_out

    daily_list: List[Dict[str, Any]] = []
    peak_day: Optional[Dict[str, Any]] = None
    for d_str in sorted(daily_map.keys()):
        dm = daily_map[d_str]
        item = {
            "date": dm["date"],
            "total": dm["total"],
            "input": dm["input"],
            "cache": dm["cache"],
            "output": dm["output"],
            "net": dm["net"],
            "calls": dm["calls"],
            "convs": len(dm["convs"]),
        }
        daily_list.append(item)
        if peak_day is None or item["total"] > peak_day["total"]:
            peak_day = item

    monthly_list: List[Dict[str, Any]] = []
    for mo_str in sorted(monthly_map.keys()):
        mom = monthly_map[mo_str]
        monthly_list.append(
            {
                "month": mom["month"],
                "total": mom["total"],
                "input": mom["input"],
                "cache": mom["cache"],
                "output": mom["output"],
                "net": mom["net"],
                "calls": mom["calls"],
                "convs": len(mom["convs"]),
                "activeDays": len(mom["days"]),
            }
        )

    models_list: List[Dict[str, Any]] = []
    for m_name, mm in sorted(
        model_map.items(), key=lambda kv: kv[1]["total"], reverse=True
    ):
        pct = round((mm["total"] / grand_total) * 100, 1) if grand_total > 0 else 0.0
        models_list.append(
            {
                "name": m_name,
                "total": mm["total"],
                "input": mm["input"],
                "cache": mm["cache"],
                "output": mm["output"],
                "net": mm["net"],
                "calls": mm["calls"],
                "pct": pct,
            }
        )

    live_list = sorted(
        (c for c in records.values() if not c.get("archived")),
        key=lambda c: c.get("lastTsEpoch", 0.0),
        reverse=True,
    )
    archived_list = sorted(
        (c for c in records.values() if c.get("archived")),
        key=lambda c: c.get("lastTsEpoch", 0.0),
        reverse=True,
    )[:120]
    ordered_convs = sorted(
        live_list + archived_list,
        key=lambda c: c.get("lastTsEpoch", 0.0),
        reverse=True,
    )

    def _to_conv_summary(c: Dict[str, Any]) -> Dict[str, Any]:
        hourly_keys = list((c.get("hourly") or {}).keys())
        active_dates = sorted({k[:10] for k in hourly_keys if len(k) >= 10})
        active_months = sorted({k[:7] for k in hourly_keys if len(k) >= 7})
        return {
            "id": c["id"],
            "shortId": c["shortId"],
            "title": c["title"],
            "isSubagent": c["isSubagent"],
            "archived": bool(c.get("archived", False)),
            "source": c["source"],
            "model": c["model"],
            "currentCtx": c["currentCtx"],
            "refLimit": get_model_context_limit(c["model"], c["currentCtx"]),
            "lastInput": c["lastInput"],
            "lastCache": c["lastCache"],
            "lastOutput": c["lastOutput"],
            "peakCtx": c["peakCtx"],
            "compacted": c["compacted"],
            "totalTokens": c["totalTokens"],
            "inputTokens": c["inputTokens"],
            "cacheReadTokens": c["cacheReadTokens"],
            "outputTokens": c["outputTokens"],
            "netTokens": c["netTokens"],
            "stepCount": c["stepCount"],
            "lastTs": c["lastTs"],
            "lastDate": c["lastDate"],
            "lastMonth": c["lastMonth"],
            "activeDates": active_dates,
            "activeMonths": active_months,
        }

    conv_summaries = [_to_conv_summary(c) for c in ordered_convs]
    current_summary = None
    if current:
        for cs in conv_summaries:
            if cs["id"] == current["id"]:
                current_summary = cs
                break
        if current_summary is None:
            current_summary = _to_conv_summary(current)

    today_info = daily_map.get(today_str)
    this_month_info = monthly_map.get(this_month_str)

    return {
        "generatedAt": now.strftime("%Y-%m-%d %H:%M:%S"),
        "today": today_str,
        "currentYear": now.year,
        "availableYears": sorted(years_set, reverse=True),
        "summary": {
            "totalTokens": grand_total,
            "inputTokens": total_in,
            "cacheReadTokens": total_cache,
            "outputTokens": total_out,
            "netTokens": grand_net,
            "conversationCount": len(records),
            "mainConversationCount": sum(
                1 for c in records.values() if not c["isSubagent"]
            ),
            "archivedCount": sum(1 for c in records.values() if c.get("archived")),
            "callCount": total_calls,
            "peakDay": peak_day,
            "peakContext": (
                {
                    "tokens": peak_ctx_val,
                    "convId": peak_ctx_conv["id"],
                    "title": peak_ctx_conv["title"],
                }
                if peak_ctx_conv
                else None
            ),
            "todayTokens": today_info["total"] if today_info else 0,
            "todayNet": today_info["net"] if today_info else 0,
            "todayCalls": today_info["calls"] if today_info else 0,
            "thisMonth": this_month_str,
            "thisMonthTokens": this_month_info["total"] if this_month_info else 0,
            "thisMonthNet": this_month_info["net"] if this_month_info else 0,
        },
        "currentConv": current_summary,
        "daily": daily_list,
        "monthly": monthly_list,
        "models": models_list,
        "conversations": conv_summaries,
        "diagnostics": dict(_LAST_DIAGNOSTICS),
    }


def compute_conversation_detail(conv_id: str) -> Dict[str, Any]:
    """On-demand detail analysis (top context jumps & sparkline) for one live conversation."""
    records, live_convs, _ = sync_all_conversations(skip_if_unchanged=False)
    conv = live_convs.get(conv_id)
    if not conv:
        matches = [c for cid, c in live_convs.items() if cid.startswith(conv_id)]
        if matches:
            conv = matches[0]

    if not conv:
        archived = records.get(conv_id)
        if archived:
            return {
                "id": archived["id"],
                "shortId": archived["shortId"],
                "title": archived["title"],
                "archived": True,
                "topJumps": [],
                "ctxSeries": [],
            }
        return {"error": "Conversation not found"}

    hints: Dict[int, Dict[str, Any]] = {}
    for tx in conv["paths"]:
        try:
            with tx.open("r", encoding="utf-8", errors="replace") as fh:
                for line in fh:
                    if '"USER_INPUT"' in line:
                        try:
                            obj = json.loads(line)
                            idx = obj.get("step_index")
                            if isinstance(idx, int):
                                hints[idx] = {"kind": "user", "tools": []}
                        except Exception:
                            pass
                    elif '"SYSTEM_MESSAGE"' in line:
                        try:
                            obj = json.loads(line)
                            idx = obj.get("step_index")
                            if isinstance(idx, int):
                                hints[idx] = {"kind": "system", "tools": []}
                        except Exception:
                            pass
                    elif '"PLANNER_RESPONSE"' in line and '"tool_calls"' in line:
                        try:
                            obj = json.loads(line)
                            idx = obj.get("step_index")
                            tcalls = obj.get("tool_calls") or []
                            if isinstance(idx, int) and isinstance(tcalls, list) and tcalls:
                                names: List[str] = []
                                for tc in tcalls:
                                    if isinstance(tc, dict):
                                        fn = (
                                            tc.get("name")
                                            or tc.get("tool_name")
                                            or (tc.get("function") or {}).get("name")
                                        )
                                        if fn:
                                            names.append(str(fn))
                                if names:
                                    uniq = list(dict.fromkeys(names))
                                    hints[idx] = {"kind": "tools", "tools": uniq[:3]}
                        except Exception:
                            pass
        except OSError:
            continue

    steps = conv["steps"]
    jumps: List[Dict[str, Any]] = []
    prev_ctx = 0
    prev_idx = -1
    for s in steps:
        ctx = s["context_tokens"]
        delta = ctx - prev_ctx
        if prev_ctx > 0 and delta > 0:
            parts: List[str] = []
            for idx in range(prev_idx, s["step_index"]):
                h = hints.get(idx)
                if not h:
                    continue
                if h["kind"] == "tools":
                    parts.append("tool:" + ", ".join(h["tools"]))
                else:
                    parts.append(h["kind"])
            uniq_parts = list(dict.fromkeys(parts))[:2]
            jumps.append(
                {
                    "stepIndex": s["step_index"],
                    "delta": delta,
                    "ctxAfter": ctx,
                    "reasonTags": uniq_parts if uniq_parts else ["other"],
                }
            )
        elif prev_ctx == 0:
            jumps.append(
                {
                    "stepIndex": s["step_index"],
                    "delta": ctx,
                    "ctxAfter": ctx,
                    "reasonTags": ["init"],
                }
            )
        prev_ctx = ctx
        prev_idx = s["step_index"]

    jumps.sort(key=lambda x: x["delta"], reverse=True)

    n = len(steps)
    if n <= 48:
        sampled = steps
    else:
        stride = (n - 1) / 47.0
        indices = sorted({int(round(i * stride)) for i in range(48)})
        sampled = [steps[i] for i in indices]

    ctx_series = [
        {"step": s["step_index"], "ctx": s["context_tokens"]} for s in sampled
    ]

    by_day: Dict[str, int] = collections.defaultdict(int)
    for s in steps:
        if s["date"]:
            by_day[s["date"]] += s["total_tokens"]

    return {
        "id": conv["id"],
        "shortId": conv["shortId"],
        "title": conv["title"],
        "archived": False,
        "model": conv["model"],
        "source": conv["source"],
        "stepCount": conv["stepCount"],
        "currentCtx": conv["currentCtx"],
        "peakCtx": conv["peakCtx"],
        "compacted": conv["compacted"],
        "totalTokens": conv["totalTokens"],
        "inputTokens": conv["inputTokens"],
        "cacheReadTokens": conv["cacheReadTokens"],
        "outputTokens": conv["outputTokens"],
        "netTokens": conv["netTokens"],
        "topJumps": jumps[:6],
        "ctxSeries": ctx_series,
        "daily": [{"date": d, "total": by_day[d]} for d in sorted(by_day.keys())],
    }


def compute_day_detail(date_str: str) -> Dict[str, Any]:
    """24-hour bin aggregation for a single date across live + archived conversations."""
    records, _, _ = sync_all_conversations(skip_if_unchanged=False)
    bins: List[Dict[str, Any]] = [
        {
            "hour": h,
            "total": 0,
            "input": 0,
            "cache": 0,
            "output": 0,
            "net": 0,
            "calls": 0,
            "convs": set(),
        }
        for h in range(24)
    ]

    day_total = 0
    day_in = 0
    day_cache = 0
    day_out = 0
    day_calls = 0
    day_conv_ids: Set[str] = set()
    prefix = "%sT" % date_str

    for cid, c in records.items():
        for h_key, hm in (c.get("hourly") or {}).items():
            if not h_key.startswith(prefix):
                continue
            try:
                h = int(h_key[11:13])
            except ValueError:
                h = 0
            if not (0 <= h <= 23):
                h = 0

            b = bins[h]
            b["total"] += hm["total"]
            b["input"] += hm["input"]
            b["cache"] += hm["cache"]
            b["output"] += hm["output"]
            b["net"] += hm["net"]
            b["calls"] += hm["calls"]
            b["convs"].add(cid)

            day_total += hm["total"]
            day_in += hm["input"]
            day_cache += hm["cache"]
            day_out += hm["output"]
            day_calls += hm["calls"]
            day_conv_ids.add(cid)

    hourly: List[Dict[str, Any]] = []
    peak_hour: Optional[Dict[str, Any]] = None
    active_hours = 0
    for b in bins:
        item = {
            "hour": b["hour"],
            "total": b["total"],
            "input": b["input"],
            "cache": b["cache"],
            "output": b["output"],
            "net": b["net"],
            "calls": b["calls"],
            "convs": len(b["convs"]),
        }
        hourly.append(item)
        if item["total"] > 0:
            active_hours += 1
            if peak_hour is None or item["total"] > peak_hour["total"]:
                peak_hour = item

    return {
        "date": date_str,
        "total": day_total,
        "input": day_in,
        "cache": day_cache,
        "output": day_out,
        "net": day_in + day_out,
        "calls": day_calls,
        "convs": len(day_conv_ids),
        "activeHours": active_hours,
        "peakHour": peak_hour,
        "hourly": hourly,
    }


def make_concise_text(payload: Dict[str, Any]) -> str:
    """Return minimal aggregate stats only (no conversation titles or private paths)."""
    cur = payload.get("currentConv")
    s = payload["summary"]
    parts: List[str] = []
    if cur:
        pct = (cur["currentCtx"] / cur["refLimit"]) * 100 if cur["refLimit"] > 0 else 0.0
        parts.append(
            "Latest Context: %s / %s (%.1f%%)"
            % (fmt_short_en(cur["currentCtx"]), fmt_short_en(cur["refLimit"]), pct)
        )
    peak = s.get("peakDay")
    peak_str = (
        ", Peak Day %s (%s)" % (fmt_short_en(peak["total"]), peak["date"]) if peak else ""
    )
    parts.append(
        "Total Tokens: %s (Today %s, Month %s%s)"
        % (
            fmt_short_en(s["totalTokens"]),
            fmt_short_en(s["todayTokens"]),
            fmt_short_en(s["thisMonthTokens"]),
            peak_str,
        )
    )
    return "\n".join(parts)


def read_app_html() -> str:
    if APP_HTML_PATH.exists():
        return APP_HTML_PATH.read_text(encoding="utf-8")
    return "<!doctype html><html><body><p>Token Stats UI bundle missing.</p></body></html>"


# ---------------------------------------------------------------------------
# Pure stdlib MCP JSON-RPC 2.0 Server (stdio, newline-delimited JSON)
# ---------------------------------------------------------------------------

TOOL_DEFINITIONS: List[Dict[str, Any]] = [
    {
        "name": "open_token_stats",
        "title": "Token Stats",
        "description": "Open the read-only Antigravity Token Stats dashboard.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "conv_id": {
                    "type": ["string", "null"],
                    "description": "Optional conversation ID or prefix to focus.",
                }
            },
        },
        "_meta": {
            "ui": {"resourceUri": APP_URI},
            "com.google.antigravity/ui": {
                "entrypoints": [
                    {"type": "aux_pane", "title": "Token Stats"},
                    {"type": "global", "title": "Token Stats"},
                ]
            },
        },
    },
    {
        "name": "refresh_dashboard",
        "title": "Refresh Dashboard",
        "description": "App-only fast refresh for Token Stats.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "conv_id": {"type": ["string", "null"]},
            },
        },
        "_meta": {"ui": {"visibility": ["app"]}},
    },
    {
        "name": "get_conversation_detail",
        "title": "Conversation Detail",
        "description": "App-only on-demand context jump & sparkline loader.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "conv_id": {"type": "string"},
            },
            "required": ["conv_id"],
        },
        "_meta": {"ui": {"visibility": ["app"]}},
    },
    {
        "name": "get_day_detail",
        "title": "Day Hourly Detail",
        "description": "App-only on-demand 24-hour breakdown for a single date.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "date": {"type": "string"},
            },
            "required": ["date"],
        },
        "_meta": {"ui": {"visibility": ["app"]}},
    },
]

RESOURCE_DEFINITIONS: List[Dict[str, Any]] = [
    {
        "uri": APP_URI,
        "name": "Token Stats UI",
        "title": "Token Stats",
        "description": "Self-contained interactive UI for Antigravity Token Stats.",
        "mimeType": "text/html;profile=mcp-app",
        "_meta": {"ui": {"prefersBorder": False}},
    }
]


def handle_tool_call(name: str, arguments: Dict[str, Any]) -> Dict[str, Any]:
    args = arguments if isinstance(arguments, dict) else {}
    if name == "open_token_stats":
        payload = build_dashboard_payload(conv_id=args.get("conv_id"))
        return {
            "content": [{"type": "text", "text": make_concise_text(payload)}],
            "structuredContent": payload,
            "isError": False,
        }
    if name == "refresh_dashboard":
        payload = build_dashboard_payload(conv_id=args.get("conv_id"))
        return {
            "content": [{"type": "text", "text": "ok"}],
            "structuredContent": payload,
            "isError": False,
        }
    if name == "get_conversation_detail":
        cid = str(args.get("conv_id") or "")
        detail = compute_conversation_detail(cid)
        return {
            "content": [{"type": "text", "text": "ok"}],
            "structuredContent": detail,
            "isError": False,
        }
    if name == "get_day_detail":
        date_str = str(args.get("date") or "")
        detail = compute_day_detail(date_str)
        return {
            "content": [{"type": "text", "text": "ok"}],
            "structuredContent": detail,
            "isError": False,
        }
    return {
        "content": [{"type": "text", "text": "Unknown tool: %s" % name}],
        "isError": True,
    }


def handle_rpc_message(msg: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    method = msg.get("method")
    req_id = msg.get("id")
    params = msg.get("params") or {}

    # Notifications have no id and require no response
    if req_id is None:
        return None

    def ok(result: Dict[str, Any]) -> Dict[str, Any]:
        return {"jsonrpc": "2.0", "id": req_id, "result": result}

    def err(code: int, message: str) -> Dict[str, Any]:
        return {"jsonrpc": "2.0", "id": req_id, "error": {"code": code, "message": message}}

    if method == "initialize":
        req_ver = params.get("protocolVersion")
        proto_ver = req_ver if isinstance(req_ver, str) and req_ver else DEFAULT_PROTOCOL_VERSION
        return ok(
            {
                "protocolVersion": proto_ver,
                "capabilities": {
                    "tools": {"listChanged": False},
                    "resources": {"subscribe": False, "listChanged": False},
                },
                "serverInfo": {
                    "name": SERVER_NAME,
                    "version": SERVER_VERSION,
                },
            }
        )

    if method == "ping":
        return ok({})

    if method == "tools/list":
        return ok({"tools": TOOL_DEFINITIONS})

    if method == "tools/call":
        tool_name = str(params.get("name") or "")
        tool_args = params.get("arguments") or {}
        try:
            return ok(handle_tool_call(tool_name, tool_args))
        except Exception as exc:
            return ok(
                {
                    "content": [{"type": "text", "text": "Internal error: %s" % exc}],
                    "isError": True,
                }
            )

    if method == "resources/list":
        return ok({"resources": RESOURCE_DEFINITIONS})

    if method == "resources/templates/list":
        return ok({"resourceTemplates": []})

    if method == "resources/read":
        uri = str(params.get("uri") or "")
        if uri == APP_URI:
            return ok(
                {
                    "contents": [
                        {
                            "uri": APP_URI,
                            "mimeType": "text/html;profile=mcp-app",
                            "text": read_app_html(),
                        }
                    ]
                }
            )
        return err(-32602, "Unknown resource URI: %s" % uri)

    if method == "prompts/list":
        return ok({"prompts": []})

    return err(-32601, "Method not found: %s" % method)


def _background_sync_loop() -> None:
    """Silent daemon watcher: stat()-only check every 30s; writes ONLY on real change."""
    try:
        sync_all_conversations(skip_if_unchanged=False)
    except Exception:
        pass
    while not _STOP_EVENT.wait(SYNC_INTERVAL_SECONDS):
        try:
            sync_all_conversations(skip_if_unchanged=True)
        except Exception:
            pass


def serve_stdio() -> None:
    stdin = io.TextIOWrapper(sys.stdin.buffer, encoding="utf-8", errors="replace")
    stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", newline="\n")
    write_lock = threading.Lock()

    for line in stdin:
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except Exception:
            resp = {
                "jsonrpc": "2.0",
                "id": None,
                "error": {"code": -32700, "message": "Parse error"},
            }
            with write_lock:
                stdout.write(json.dumps(resp, ensure_ascii=False, separators=(",", ":")) + "\n")
                stdout.flush()
            continue

        if not isinstance(msg, dict):
            continue

        resp = handle_rpc_message(msg)
        if resp is not None:
            with write_lock:
                stdout.write(json.dumps(resp, ensure_ascii=False, separators=(",", ":")) + "\n")
                stdout.flush()


def _parse_cli() -> None:
    global _DATA_DIR
    parser = argparse.ArgumentParser(add_help=False)
    parser.add_argument("--data-dir", default=None)
    args, _ = parser.parse_known_args()
    if args.data_dir:
        _DATA_DIR = pathlib.Path(args.data_dir).expanduser()


if __name__ == "__main__":
    _parse_cli()
    sync_thread = threading.Thread(
        target=_background_sync_loop,
        name="token-stats-sync",
        daemon=True,
    )
    sync_thread.start()
    try:
        serve_stdio()
    except (KeyboardInterrupt, BrokenPipeError):
        pass
    finally:
        _STOP_EVENT.set()
