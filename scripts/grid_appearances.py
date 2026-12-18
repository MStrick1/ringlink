"""Compact positive attendance witnesses for grid categories, independent of graph deduplication."""
import json
import re
from pathlib import Path
from event_promotions import expected_promotion, FAMILY, norm

CONFIG = json.loads((Path(__file__).resolve().parent.parent / "ring-grid-event-series.json").read_text(encoding="utf-8"))
PREFIX = re.compile(CONFIG["prefix"], re.I)
SERIES = [(promotion, label, re.compile(pattern, re.I)) for promotion, label, pattern in CONFIG["series"]]

def keys_for_event(event):
    """One witness per recognizable series, era/promotion, and corroborated brand.
    JS rechecks the original event/promotion against the same title patterns.
    """
    name, day, promotion, _ = event
    if not all((name, day, promotion)):
        return ()
    p = norm(promotion)
    keys = []
    year = re.match(r"^(\d{4})(?:$|[-/.])", day)
    if year and 1950 <= int(year[1]) <= 2029:
        keys.append(("decade", int(year[1]) // 10 * 10, p))
    expected, joint = expected_promotion(name)
    if expected and not joint and p in FAMILY[expected]:
        keys.append(("brand", expected, p))
    title = PREFIX.sub("", name.strip())
    for series_promotion, label, pattern in SERIES:
        if not pattern.match(title):
            continue
        if series_promotion == "WCW" and label == "Starrcade" and (not year or int(year[1]) < 1988):
            continue
        if p in FAMILY.get(series_promotion, ()) or (series_promotion == "WWE" and p in FAMILY["NXT"]):
            keys.append(("series", label, p))
    return tuple(keys)
