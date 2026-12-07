"""Recover only well-supported two-sided bouts from participant outcome labels."""
import re

OUTCOMES = {"win": "win", "loss": "loss", "lose": "loss", "lost": "loss"}
TAG_SIZES = {"tag team": {2, 3}, "six man tag": {3}, "trios": {3},
             "eight man tag": {4}, "ten man tag": {5}}
# A source row incorrectly marked singles can be a conventional 2-on-2.
# Do not infer arbitrary sides for unknown match types or multi-team matches.
def recover(k, stip, participants, results):
    if any(team or entry for _, team, entry in participants):
        return None
    if re.search(r"battle|rumble|gauntlet|elimination|survivor|multi|three way|four way|five way|six way|handicap|royal|tournament", stip):
        return None
    sizes = {2} if k == "singles" else TAG_SIZES.get(k)
    if not sizes:
        return None
    wins, losses = [], []
    for wrestler, _, _ in participants:
        result = OUTCOMES.get(results.get(wrestler, "").strip().lower())
        if result == "win":
            wins.append(wrestler)
        elif result == "loss":
            losses.append(wrestler)
        else:
            return None
    if len(wins) != len(losses) or len(wins) not in sizes:
        return None
    return [wins, losses]
