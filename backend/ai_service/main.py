import io
from typing import Optional

import uvicorn
from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageOps, UnidentifiedImageError

from detection import DETECTION_MODE, detect_infrastructure
from embeddings import EMBEDDING_MODE, compute_similarity, generate_embedding
from resolution_check import compare_before_after

app = FastAPI(title="CivicEye AI Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def _load_pil_image(raw_bytes: bytes) -> Image.Image:
    """Decode raw bytes into an EXIF-corrected RGB PIL Image."""
    try:
        image = Image.open(io.BytesIO(raw_bytes))
        image = ImageOps.exif_transpose(image)
        return image.convert("RGB")
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=f"Invalid image file: {exc}") from exc


@app.get("/")
async def root():
    return {
        "service": "CivicEye AI Microservice",
        "version": "1.0.0",
        "endpoints": ["/detect", "/embed", "/compare-resolution", "/health"],
        "note": "Detection uses YOLOv8 COCO model in demo mode for infrastructure categories",
    }


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "detection_mode": DETECTION_MODE,
        "embedding_mode": EMBEDDING_MODE,
    }


@app.post("/detect")
async def detect(
    image: UploadFile = File(...),
    category_hint: Optional[str] = Query(default=None),
):
    contents = await image.read()
    pil_image = _load_pil_image(contents)
    result = detect_infrastructure(pil_image, category_hint=category_hint)
    return result


@app.post("/embed")
async def embed(image: UploadFile = File(...)):
    contents = await image.read()
    pil_image = _load_pil_image(contents)
    result = generate_embedding(pil_image)
    return result


@app.post("/compare-resolution")
async def compare_resolution(
    before: UploadFile = File(...),
    after: UploadFile = File(...),
):
    before_bytes = await before.read()
    after_bytes = await after.read()
    before_img = _load_pil_image(before_bytes)
    after_img = _load_pil_image(after_bytes)
    result = compare_before_after(before_img, after_img)
    return result


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
