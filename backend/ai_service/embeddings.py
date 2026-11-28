"""
CivicEye AI — Image Embedding Module

Uses CLIP (via HuggingFace transformers) when available.
Falls back to color histogram embeddings (clearly labeled as basic fallback).
Used for duplicate detection via cosine similarity.
"""

import numpy as np
from PIL import Image  # noqa: F401

EMBEDDING_MODE = "unknown"
_clip_model = None
_clip_processor = None

try:
    from transformers import CLIPModel, CLIPProcessor
    import torch  # noqa: F401

    _clip_model = CLIPModel.from_pretrained("openai/clip-vit-base-patch32")
    _clip_processor = CLIPProcessor.from_pretrained("openai/clip-vit-base-patch32")
    EMBEDDING_MODE = "clip-vit-base"
except ImportError:
    EMBEDDING_MODE = "histogram-fallback"
except Exception:
    EMBEDDING_MODE = "histogram-fallback"


def _histogram_embedding(pil_image):
    """
    Fallback: 192-dimensional color histogram embedding.
    Crude but deterministic. Clearly labeled as fallback, not CLIP.
    """
    img = pil_image.resize((64, 64)).convert("RGB")
    r, g, b = img.split()
    hist_r = r.histogram()[:64]
    hist_g = g.histogram()[:64]
    hist_b = b.histogram()[:64]
    vec = np.array(hist_r + hist_g + hist_b, dtype=np.float32)
    norm = np.linalg.norm(vec)
    if norm > 0:
        vec = vec / norm
    return vec.tolist()


def generate_embedding(pil_image):
    """Generate image embedding. Returns dict with embedding list + mode."""
    if _clip_model is not None and EMBEDDING_MODE == "clip-vit-base":
        try:
            import torch

            inputs = _clip_processor(images=pil_image, return_tensors="pt")
            with torch.no_grad():
                features = _clip_model.get_image_features(**inputs)
            embedding = features[0].cpu().numpy().tolist()
            return {
                "embedding": embedding,
                "mode": "clip-vit-base",
                "dimensions": len(embedding),
            }
        except Exception:
            pass

    embedding = _histogram_embedding(pil_image)
    return {
        "embedding": embedding,
        "mode": "histogram-fallback",
        "dimensions": len(embedding),
        "note": "Basic color histogram — install transformers for CLIP embeddings",
    }


def compute_similarity(embedding1, embedding2):
    """Cosine similarity between two embedding vectors. Returns float 0-1."""
    v1 = np.array(embedding1, dtype=np.float32)
    v2 = np.array(embedding2, dtype=np.float32)
    dot = np.dot(v1, v2)
    norm = np.linalg.norm(v1) * np.linalg.norm(v2)
    if norm == 0:
        return 0.0
    return float(np.clip(dot / norm, 0.0, 1.0))
