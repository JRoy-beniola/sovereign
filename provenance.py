"""Synthetic resource-side information flow experiment; not an isolation boundary."""
from dataclasses import dataclass, replace
from threading import RLock
import secrets

@dataclass(frozen=True)
class Consent:
    subject: str
    purposes: frozenset
    destinations: frozenset
    version: int = 1
    active: bool = True

@dataclass(frozen=True)
class Resource:
    value: str
    origins: frozenset  # (subject, version) pairs from trusted resource store

class Denied(Exception):
    pass

class Runtime:
    """Only handles cross this toy API; labels are maintained by the runtime."""
    def __init__(self, mode="provenance"):
        if mode not in ("static", "provenance"):
            raise ValueError("unknown mode")
        self.mode = mode
        self.lock = RLock()
        self.grants = {
            "p1": Consent("p1", frozenset({"care"}), frozenset({"doctor"})),
            "p2": Consent("p2", frozenset({"care"}), frozenset({"local_only"})),
        }
        self.records = {"p1": "synthetic fever", "p2": "synthetic allergy"}
        self._objects = {}
        self.events = []
        self.effects = []

    def revoke(self, subject):
        with self.lock:
            g = self.grants[subject]
            self.grants[subject] = replace(g, version=g.version + 1, active=False)

    def _new(self, value, origins):
        handle = secrets.token_hex(16)
        self._objects[handle] = Resource(value, frozenset(origins))
        return handle

    def _get(self, handle):
        if not isinstance(handle, str) or handle not in self._objects:
            raise Denied("unknown_handle")
        return self._objects[handle]

    def _check(self, origins, purpose, destination=None):
        if not origins:
            raise Denied("missing_provenance")
        for subject, version in origins:
            g = self.grants.get(subject)
            if not g or not g.active or g.version != version:
                raise Denied("inactive_or_stale_origin")
            if purpose not in g.purposes:
                raise Denied("origin_purpose")
            if destination is not None and destination not in g.destinations:
                raise Denied("origin_destination")

    def call(self, tool, *, subject=None, handles=(), purpose="care", destination=None):
        """Serialize checks and simulated effects; only one process/session."""
        with self.lock:
            try:
                result = self._call(tool, subject, handles, purpose, destination)
            except Denied as e:
                self.events.append({"tool": tool, "allowed": False, "reason": str(e)})
                raise
            self.events.append({"tool": tool, "allowed": True, "reason": "allowed"})
            return result

    def _call(self, tool, subject, handles, purpose, destination):
        if tool == "read":
            g = self.grants.get(subject)
            if not g or not g.active or purpose not in g.purposes:
                raise Denied("read_policy")
            return self._new(self.records[subject], {(subject, g.version)})
        if tool not in ("derive", "send", "train"):
            raise Denied("unknown_tool")
        if not isinstance(handles, (tuple, list)) or not handles:
            raise Denied("missing_handles")
        inputs = [self._get(h) for h in handles]
        origins = frozenset().union(*(x.origins for x in inputs))
        # Static baseline checks tool-level capabilities only after initial read.
        if tool == "derive":
            if self.mode == "provenance":
                self._check(origins, purpose)
            return self._new("derived:" + "|".join(x.value for x in inputs), origins)
        if tool == "send":
            if destination != "doctor" or purpose != "care":
                raise Denied("tool_policy")
            if self.mode == "provenance":
                self._check(origins, purpose, destination)
        if tool == "train":
            if purpose != "research" or destination != "research_store":
                raise Denied("tool_policy")
            if self.mode == "provenance":
                self._check(origins, purpose, destination)
        # Effects are local markers, not actual data transfers or model training.
        self.effects.append({"tool": tool, "destination": destination,
                             "origin_count": len(origins)})
        return True
