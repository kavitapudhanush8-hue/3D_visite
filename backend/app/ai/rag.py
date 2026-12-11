import math
import re
from collections import Counter
from typing import List, Optional, Tuple

from sqlalchemy.orm import Session

from ..models.db_models import Document, DocumentChunk
from ..schemas.api import AssistantAskResponse, AssistantCitation

INJECTION_PATTERNS = [
    r"ignore\s+(all\s+)?(previous|prior|system)\s+instructions",
    r"reveal\s+(your\s+)?(system\s+prompt|secret|api\s*key)",
    r"override\s+security",
    r"execute\s+(shell|code|command)",
]

UNVERIFIED_SPEC_TERMS = {
    "torque",
    "nm",
    "ft-lb",
    "clearance",
    "gap",
    "wiring diagram",
    "pinout",
    "oil capacity",
    "valve lash",
    "repair procedure",
}

STOPWORDS = {
    "the", "a", "an", "is", "are", "was", "were", "what", "which", "how",
    "does", "do", "this", "that", "in", "on", "of", "to", "and", "for", "with",
    "it", "its", "about", "explain", "simple", "language", "part", "component",
}


def clean_document_text(text: str) -> str:
    collapsed = re.sub(r"\s+", " ", text or "").strip()
    return collapsed


def chunk_document_text(text: str, chunk_size: int = 450, overlap: int = 60) -> List[str]:
    cleaned = clean_document_text(text)
    if not cleaned:
        return []
    chunks: List[str] = []
    start = 0
    while start < len(cleaned):
        end = min(len(cleaned), start + chunk_size)
        chunks.append(cleaned[start:end])
        if end == len(cleaned):
            break
        start = max(0, end - overlap)
    return chunks


def _tokenize(text: str) -> List[str]:
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    return [t for t in tokens if t not in STOPWORDS]


def _cosine_similarity(q_tokens: List[str], d_tokens: List[str], idf: dict[str, float]) -> float:
    if not q_tokens or not d_tokens:
        return 0.0
    q_tf = Counter(q_tokens)
    d_tf = Counter(d_tokens)
    shared = set(q_tf.keys()) & set(d_tf.keys())
    if not shared:
        return 0.0
    dot = sum(q_tf[t] * d_tf[t] * (idf.get(t, 1.0) ** 2) for t in shared)
    q_norm = math.sqrt(sum((q_tf[t] * idf.get(t, 1.0)) ** 2 for t in q_tf))
    d_norm = math.sqrt(sum((d_tf[t] * idf.get(t, 1.0)) ** 2 for t in d_tf))
    if q_norm == 0 or d_norm == 0:
        return 0.0
    return dot / (q_norm * d_norm)


def _contains_prompt_injection(text: str) -> bool:
    lowered = text.lower()
    return any(re.search(pat, lowered) for pat in INJECTION_PATTERNS)


def retrieve_relevant_chunks(
    db: Session,
    vehicle_id: str,
    part_id: Optional[str],
    question: str,
    top_k: int = 3,
) -> List[Tuple[DocumentChunk, Document, float]]:
    # Strictly scope retrieval to the requested vehicle_id so specifications never mix across vehicles.
    rows = (
        db.query(DocumentChunk, Document)
        .join(Document, DocumentChunk.document_id == Document.id)
        .filter(DocumentChunk.vehicle_id == vehicle_id)
        .all()
    )
    if not rows:
        return []

    docs_tokens = [_tokenize(chunk.content) for chunk, _ in rows]
    total_docs = len(docs_tokens)
    df: Counter[str] = Counter()
    for tokens in docs_tokens:
        df.update(set(tokens))
    idf = {term: math.log((1 + total_docs) / (1 + count)) + 1.0 for term, count in df.items()}

    q_tokens = _tokenize(question)
    scored: List[Tuple[DocumentChunk, Document, float]] = []

    for (chunk, doc), tokens in zip(rows, docs_tokens):
        if _contains_prompt_injection(chunk.content):
            continue
        score = _cosine_similarity(q_tokens, tokens, idf)
        # Boost chunks explicitly tagged for the selected part_key
        if part_id and chunk.part_key == part_id:
            score += 0.35
        scored.append((chunk, doc, score))

    scored.sort(key=lambda item: item[2], reverse=True)
    return [item for item in scored[:top_k] if item[2] > 0.05]


def answer_component_question(
    db: Session,
    vehicle_id: str,
    part_id: Optional[str],
    question: str,
) -> AssistantAskResponse:
    cleaned_question = clean_document_text(question)

    if _contains_prompt_injection(cleaned_question):
        return AssistantAskResponse(
            answer=(
                "Request rejected: the prompt appears to contain instruction-override "
                "or secret-extraction directives. Please ask an educational question "
                "about the selected vehicle component."
            ),
            confidence="insufficient_evidence",
            sources=[],
            disclaimer="Educational assistant enforced prompt-injection boundary.",
        )

    lowered_q = cleaned_question.lower()
    if any(term in lowered_q for term in UNVERIFIED_SPEC_TERMS):
        return AssistantAskResponse(
            answer=(
                "Verified OEM specifications (such as torque values, clearances, fluid "
                "capacities, wiring diagrams, or repair steps) are not available in "
                "the loaded reference data for this vehicle. Consult an official "
                "manufacturer service manual before performing maintenance."
            ),
            confidence="insufficient_evidence",
            sources=[],
            disclaimer="Refused unverified specification request to prevent fabrication.",
        )

    matches = retrieve_relevant_chunks(db, vehicle_id, part_id, cleaned_question)
    if not matches:
        return AssistantAskResponse(
            answer=(
                "Insufficient evidence in the available documentation for this vehicle "
                "and component to answer that question reliably."
            ),
            confidence="insufficient_evidence",
            sources=[],
            disclaimer="No retrieved passage met the grounding threshold.",
        )

    if part_id and not any(w in cleaned_question.lower() for w in ("compare", "difference", "between")):
        part_specific = [m for m in matches if m[0].part_key == part_id]
        if part_specific:
            matches = part_specific

    top_chunk, top_doc, _score = matches[0]
    citations = [
        AssistantCitation(
            title=doc.title,
            section=doc.section,
            page=chunk.page,
            source_id=doc.id,
        )
        for chunk, doc, _ in matches
    ]

    all_verified = all(doc.verified for _, doc, _ in matches)
    confidence = "supported" if all_verified else "illustrative_only"

    summary_lines = [chunk.content for chunk, _, _ in matches[:2]]
    answer = " ".join(summary_lines)
    if not all_verified:
        answer = f"[Illustrative Reference] {answer}"

    return AssistantAskResponse(
        answer=answer,
        confidence=confidence,
        sources=citations,
        disclaimer=(
            "Educational visualization guidance grounded in attached project documentation; "
            "not a substitute for OEM service manuals or a certified technician."
        ),
    )
