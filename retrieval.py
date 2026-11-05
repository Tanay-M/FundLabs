"""Inspectable retrieval over the engine's own rules, with optional local vectors."""

import hashlib
import math
import re
from collections import Counter
from pathlib import Path
from threading import Lock

TOKEN = re.compile(r'[a-z0-9]+')
STOP_WORDS = set('a an the is are was were it my i why how what when did do does of to and or in on for with this that be as at from can'.split())
KNOWLEDGE = Path(__file__).parent / 'knowledge' / 'backtesting-v1.md'
EMBEDDING_MODEL = 'BAAI/bge-small-en-v1.5'


def tokens(text):
    return [word for word in TOKEN.findall(text.lower()) if word not in STOP_WORDS]


def chunks():
    source = KNOWLEDGE.read_text(encoding='utf-8')
    sections = source.split('\n## ')[1:]
    result = []
    for section in sections:
        heading, body = section.split('\n', 1)
        identifier, title = heading.split(' | ', 1)
        result.append({
            'id': f'rules.{identifier}', 'title': title, 'text': body.strip(),
            'source': 'Backtest rules', 'engine_version': '1',
        })
    return result


class RuleSearch:
    def __init__(self, data_dir, use_embeddings=False):
        self.documents = chunks()
        self.counts = [Counter(tokens(doc['title'] + ' ' + doc['text'])) for doc in self.documents]
        self.data_dir = data_dir
        self.use_embeddings = use_embeddings
        self.encoder = None
        self.vectors = None
        self.embedding_lock = Lock()

    def lexical(self, question):
        words = set(tokens(question))
        scores = []
        for counts in self.counts:
            score = 0
            for word in words:
                frequency = sum(word in doc for doc in self.counts)
                inverse_frequency = math.log(1 + len(self.documents) / (1 + frequency))
                score += counts[word] / max(1, sum(counts.values())) * inverse_frequency
            scores.append(score)
        return scores

    def prepare_embeddings(self):
        import numpy as np
        from fastembed import TextEmbedding

        # This explicit setup method is the only code that downloads embeddings.
        encoder = TextEmbedding(EMBEDDING_MODEL, cache_dir=str(self.data_dir / 'models' / 'embeddings'))
        vectors = np.array(list(encoder.embed([doc['text'] for doc in self.documents])))
        vectors /= np.linalg.norm(vectors, axis=1, keepdims=True)
        self.data_dir.mkdir(parents=True, exist_ok=True)
        np.savez(self.data_dir / 'rules-index.npz', vectors=vectors,
                 corpus_hash=hashlib.sha256(KNOWLEDGE.read_bytes()).hexdigest(), model=EMBEDDING_MODEL)

    def search(self, question, limit=3):
        scores = self.lexical(question)
        method = 'keyword'
        if self.use_embeddings:
            try:
                with self.embedding_lock:
                    dense = self.dense_scores(question)
                # Combine ranks because keyword and cosine scores use different scales.
                fused = [0.0] * len(self.documents)
                for ranking in (scores, dense):
                    order = sorted(range(len(ranking)), key=lambda index: ranking[index], reverse=True)
                    for rank, index in enumerate(order, 1):
                        if ranking[index] > 0:
                            fused[index] += 1 / (60 + rank)
                scores = fused
                method = 'local embeddings + keyword'
            except (OSError, ImportError, ValueError, RuntimeError):
                method = 'keyword (local embeddings unavailable)'
        ranked = sorted(zip(scores, self.documents), key=lambda item: item[0], reverse=True)
        matches = [dict(document, score=round(score, 4)) for score, document in ranked[:limit] if score > 0]
        return method, matches

    def dense_scores(self, question):
        import numpy as np
        from fastembed import TextEmbedding

        if self.encoder is None:
            with np.load(self.data_dir / 'rules-index.npz', allow_pickle=False) as index:
                if (str(index['corpus_hash']) != hashlib.sha256(KNOWLEDGE.read_bytes()).hexdigest()
                        or str(index['model']) != EMBEDDING_MODEL):
                    raise ValueError('The rules or model changed. Rebuild the local embedding index.')
                self.vectors = index['vectors'].copy()
            self.encoder = TextEmbedding(
                EMBEDDING_MODEL, cache_dir=str(self.data_dir / 'models' / 'embeddings'),
                local_files_only=True,
            )
        vector = np.array(list(self.encoder.embed([question]))[0])
        vector /= max(float(np.linalg.norm(vector)), 1e-12)
        return (self.vectors @ vector).tolist()
