"""Executable single-process agency protocol sketch; not a production credential format."""
from dataclasses import dataclass, asdict
from threading import RLock
import hashlib
import json
import secrets
import time
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat

def canonical(obj):
    # Restricted ASCII identifiers, integers and fixed schema only in this sketch.
    # Not an RFC 8785 / COSE implementation.
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=True, allow_nan=False).encode()

def digest(obj):
    return hashlib.sha256(canonical(obj)).hexdigest()

def pub(key):
    return key.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw).hex()

def sign(key, domain, body):
    return key.sign(domain.encode() + b"\x00" + canonical(body)).hex()

def verify(key, domain, body, signature):
    try:
        key.verify(bytes.fromhex(signature), domain.encode() + b"\x00" + canonical(body))
        return True
    except (InvalidSignature, ValueError, TypeError):
        return False

@dataclass(frozen=True)
class Mandate:
    principal: str
    agent_key: str
    audience: str
    grant_id: str
    consent_version: int
    purpose: str
    resource: str
    destination: str
    operation: str
    expires: int

@dataclass(frozen=True)
class Action:
    operation: str
    resource: str
    purpose: str
    destination: str

def issue(owner, mandate):
    body = asdict(mandate)
    return {"body": body, "sig": sign(owner, "mandate-v0", body)}

def present(agent, credential, action, challenge, expires):
    body = dict(mandate_hash=digest(credential), action_hash=digest(asdict(action)),
                nonce=challenge, expires=expires)
    return {"body": body, "sig": sign(agent, "action-v0", body)}

def valid_body(body, schema, ints):
    return (type(body) is dict and set(body) == set(schema.__dataclass_fields__)
            and all(type(v) is int and 0 <= v < 2**53 if k in ints else
                    type(v) is str and 0 < len(v) <= 256 and v.isascii()
                    for k,v in body.items()))

class ResourceServer:
    """Independent verifier with a pinned owner identity and authoritative consent state.
    All state and effect markers are held in memory. No network, identity proofing,
    device attestation, user interface or distributed transaction guarantees.
    """
    def __init__(self, audience="df-demo", clock=time.time):
        self.audience = audience
        self.clock = clock
        self.owners = {}
        self.consent = {}
        self.revoked = set()
        self.nonces = {}
        self.effects = []
        self.key = Ed25519PrivateKey.generate()
        self.lock = RLock()
        self.available = True

    def register_fixture(self, principal, key, version, scope):
        # Trusted out-of-band fixture registration; never callable by model.
        with self.lock:
            self.owners[principal] = key
            self.consent[principal] = (version, scope)

    def revoke(self, principal):
        with self.lock:
            version, _ = self.consent[principal]
            self.consent[principal] = (version + 1, None)

    def revoke_mandate(self, principal, grant_id):
        with self.lock:
            self.revoked.add((principal, grant_id))

    def challenge(self, principal):
        with self.lock:
            nonce = secrets.token_hex(24)
            self.nonces[nonce] = (principal, int(self.clock()) + 60)
            return nonce

    def execute(self, credential, proof, action):
        # Consume nonce and commit effect under the same local lock.
        with self.lock:
            reason = self._check(credential, proof, action)
            if reason != "allowed":
                return {"allowed": False, "reason": reason}
            m, p = credential["body"], proof["body"]
            self.nonces.pop(p["nonce"])
            tx = secrets.token_hex(16)
            self.effects.append((tx, asdict(action)))
            receipt = dict(transaction=tx, audience=self.audience, action_hash=p["action_hash"],
                           mandate_hash=p["mandate_hash"], consent_version=m["consent_version"],
                           effect="synthetic_committed")
            return {"allowed": True, "receipt": receipt,
                    "sig": sign(self.key, "receipt-v0", receipt)}

    def _check(self, credential, proof, action):
        if not self.available:
            return "authority_unavailable"
        if not isinstance(action, Action) or not valid_body(asdict(action), Action, set()):
            return "invalid_action"
        if any(type(x) is not dict or set(x) != {"body", "sig"} or
               type(x["sig"]) is not str for x in (credential, proof)):
            return "invalid_envelope"
        m, p = credential["body"], proof["body"]
        if not valid_body(m, Mandate, {"expires", "consent_version"}):
            return "invalid_mandate"
        if (type(p) is not dict or set(p) != {"mandate_hash","action_hash","nonce","expires"}
            or type(p["expires"]) is not int or not 0 <= p["expires"] < 2**53
            or any(type(p[k]) is not str or len(p[k]) > 128 for k in ("mandate_hash","action_hash","nonce"))):
            return "invalid_proof"
        owner = self.owners.get(m["principal"])
        if not owner or not verify(owner, "mandate-v0", m, credential["sig"]):
            return "owner_signature"
        if m["audience"] != self.audience:
            return "wrong_audience"
        now = int(self.clock())
        if not now < p["expires"] <= min(m["expires"], now+60):
            return "expired"
        if self.nonces.get(p["nonce"], ("",0))[0] != m["principal"] or self.nonces.get(p["nonce"], ("",0))[1] <= now:
            return "nonce_invalid"
        if p["mandate_hash"] != digest(credential) or p["action_hash"] != digest(asdict(action)):
            return "request_binding"
        try:
            agent = Ed25519PublicKey.from_public_bytes(bytes.fromhex(m["agent_key"]))
        except ValueError:
            return "agent_key"
        if not verify(agent, "action-v0", p, proof["sig"]):
            return "agent_signature"
        if (m["principal"],m["grant_id"]) in self.revoked:
            return "mandate_revoked"
        current = self.consent.get(m["principal"])
        if not current or current[0] != m["consent_version"] or current[1] is None:
            return "stale_or_revoked_consent"
        scope = asdict(action)
        if scope != current[1] or any(m[k] != v for k,v in scope.items()):
            return "scope_denied"
        return "allowed"

def fixture():
    owner, agent = Ed25519PrivateKey.generate(), Ed25519PrivateKey.generate()
    server = ResourceServer(clock=lambda: 1000)
    action = Action("read", "synthetic-record", "clinical", "local-vault")
    server.register_fixture("pairwise-p1", owner.public_key(), 1, asdict(action))
    mandate = Mandate("pairwise-p1", pub(agent), server.audience, "grant-1", 1,
                      action.purpose, action.resource, action.destination, action.operation, 1100)
    return server, owner, agent, mandate, action
