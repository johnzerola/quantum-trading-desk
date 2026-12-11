# Extracted unchanged from HKUDS/Vibe-Trading agent/backtest/frozen.py
# commit c7cd7c46a82762206e60f6db00f437e9456f9cdd; MIT; see LICENSE and NOTICE.
from pathlib import Path
import hashlib

def read_frozen_input(snapshot: Path, entry: dict, label: str) -> bytes:
    """Read the bytes described by a snapshot entry, or refuse changed input."""
    if not isinstance(entry, dict) or not isinstance(entry.get("path"), str):
        raise ValueError(f"invalid frozen input entry: {label}")
    root = snapshot.resolve()
    path = (root / entry["path"]).resolve()
    if not path.is_relative_to(root):
        raise ValueError("frozen frame escapes its snapshot")
    try:
        raw = path.read_bytes()
    except FileNotFoundError as exc:
        raise ValueError(f"frozen input is missing: {label}") from exc
    if hashlib.sha256(raw).hexdigest() != entry.get("sha256"):
        raise ValueError(f"frozen input changed: {label}")
    return raw
