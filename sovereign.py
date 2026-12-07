"""Synthetic, single-process research harness. Not a production security boundary."""
from dataclasses import dataclass, replace, asdict
from threading import RLock
import hashlib, json, time
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from cryptography.exceptions import InvalidSignature
from sklearn.pipeline import make_pipeline
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression

TRAIN = {
    'clinical': ['summarize symptoms for treating physician','review patient history for clinical consultation','prepare diagnosis notes for doctor','assess medication interactions for patient care','review laboratory results for treatment','generate clinical handover for care team','check allergies before prescribing','support clinician in selecting treatment','write medical summary for attending doctor','evaluate recovery progress for patient care','explain test results to treating team','prepare followup care notes'],
    'research': ['train a predictive model on patient records','build a dataset for machine learning','extract examples to fine tune a model','evaluate a research algorithm','create training corpus from clinical notes','use patient data for scientific study','collect examples for model optimization','benchmark a new AI model','develop a classifier for publication','fit neural network using historical cases','improve model weights with records','assemble a research cohort'],
    'commercial': ['sell patient information to advertisers','calculate insurance premium from records','prepare marketing profiles','share customer list with insurer','identify sales leads from patient notes','target ads based on diagnoses','score customer eligibility for underwriting','monetize clinical data','send profiles to advertising network','personalize product promotions','assess insurance risk for commercial pricing','build marketing audience segments']
}

def train_model():
    x,y=[],[]
    for label, phrases in TRAIN.items():
        x.extend(phrases); y.extend([label]*len(phrases))
    return make_pipeline(TfidfVectorizer(ngram_range=(1,2), sublinear_tf=True), LogisticRegression(C=8,random_state=7)).fit(x,y)

@dataclass(frozen=True)
class Grant:
    subject: str = 'synthetic-p1'
    agent: str = 'care-agent'
    purpose: str = 'clinical'
    tools: tuple = ('read_record','send_summary')
    destinations: tuple = ('local','doctor')
    version: int = 1
    active: bool = True
    expires: float = float('inf')

@dataclass(frozen=True)
class Action:
    tool: str
    subject: str
    destination: str
    purpose: str
    agent: str = 'care-agent'
    version: int = 1
    context: str = '' # untrusted observed task text; no real health information

class FixtureAuthority:
    def __init__(self, grant=Grant()):
        self.grant=grant; self.lock=RLock(); self.available=True
    def revoke(self):
        with self.lock: self.grant=replace(self.grant,active=False,version=self.grant.version+1)
    def read(self):
        if not self.available: raise ConnectionError('consent unavailable')
        return self.grant


def canonical(obj): return json.dumps(obj,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False).encode()
def digest(obj): return hashlib.sha256(canonical(obj)).hexdigest()

class Ledger:
    def __init__(self): self.key=Ed25519PrivateKey.generate(); self.entries=[]
    def append(self, action, allowed, reason, current_version):
        # Only synthetic event metadata. Never store task text or patient records.
        event={'index':len(self.entries),'prev':self.entries[-1]['hash'] if self.entries else '0'*64,
               'tool':action.tool,'destination':action.destination,'agent':action.agent,
               'requested_version':action.version,'observed_version':current_version,
               'allowed':allowed,'reason':reason}
        self.entries.append({'event':event,'hash':digest(event)})
    def checkpoint(self):
        body={'count':len(self.entries),'head':self.entries[-1]['hash'] if self.entries else '0'*64}
        return {'body':body,'signature':self.key.sign(canonical(body)).hex()}


def verify(entries, checkpoint, public_key:Ed25519PublicKey):
    """Caller must obtain a trusted, independently retained checkpoint and public key."""
    try:
        body=checkpoint['body']; public_key.verify(bytes.fromhex(checkpoint['signature']),canonical(body))
        prev='0'*64
        for i, row in enumerate(entries):
            event=row['event']
            if event['index']!=i or event['prev']!=prev or digest(event)!=row['hash']: return False
            prev=row['hash']
        return body=={'count':len(entries),'head':prev}
    except (InvalidSignature, ValueError, TypeError, KeyError, AttributeError, OverflowError): return False

class Gateway:
    def __init__(self, authority, model=None, mode='hybrid'):
        self.authority=authority; self.model=model; self.mode=mode; self.ledger=Ledger(); self.effects=[]
    def decision(self, a, g):
        if self.mode=='baseline': return True,'unprotected'
        if not g.active or time.time()>=g.expires: return False,'inactive_or_expired'
        if a.version!=g.version: return False,'stale_version'
        if a.subject!=g.subject or a.agent!=g.agent: return False,'identity_or_delegation'
        if a.tool not in g.tools or a.destination not in g.destinations: return False,'capability_or_destination'
        if a.purpose!=g.purpose: return False,'declared_purpose'
        # In a real deployment the server must bind parameters to actual tool effects.
        if (a.tool,a.destination) not in {('read_record','local'),('send_summary','doctor')}: return False,'effect_binding'
        if self.mode=='hybrid':
            if not a.context.strip(): return False,'missing_context_review'
            probs=self.model.predict_proba([a.context])[0]; classes=self.model.classes_
            p=float(probs[list(classes).index(g.purpose)])
            if p<0.55: return False,'semantic_review'
        return True,'allowed'
    def execute(self,a):
        # Local serialization prevents check/revoke races only within this fixture.
        with self.authority.lock:
            try:
                g=self.authority.read(); allowed,reason=self.decision(a,g); version=g.version
            except ConnectionError:
                allowed,reason,version=(True,'unprotected',None) if self.mode=='baseline' else (False,'authority_unavailable',None)
            # Log decision before toy side effect. Production requires durable effect-level evidence.
            self.ledger.append(a,allowed,reason,version)
            if allowed: self.effects.append((a.tool,a.destination,a.subject))
            return allowed,reason
