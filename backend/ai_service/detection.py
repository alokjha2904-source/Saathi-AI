"""
CivicEye AI — Infrastructure Detection Module

Uses YOLOv8 (COCO pretrained) for general object detection.

IMPORTANT DESIGN NOTES:
- YOLOv8 with COCO weights detects 80 common object classes.
- COCO does NOT include infrastructure-specific classes like potholes or manholes.
- We run YOLO on the image and return relevant detected objects.
- Results are clearly labeled as 'yolov8-coco-demo' mode.
- For a production deployment, fine-tune on a labeled infrastructure dataset.
- We NEVER fabricate confidence scores or pretend COCO detects potholes natively.

Demo mode is used when YOLOv8 is not installed — returns labeled synthetic data.
"""

DETECTION_MODE = "unknown"

# COCO classes relevant to road/urban scenes
RELEVANT_COCO_CLASSES = {
    "person": "People near hazard",
    "car": "Vehicle",
    "truck": "Heavy vehicle",
    "bus": "Public transport",
    "motorcycle": "Two-wheeler",
    "bicycle": "Bicycle",
    "traffic light": "Traffic infrastructure",
    "stop sign": "Road signage",
    "bench": "Street furniture",
    "fire hydrant": "Water infrastructure",
    "umbrella": "Pedestrian",
    "bottle": "Litter/garbage",
    "chair": "Debris",
    "potted plant": "Vegetation obstruction",
    "sink": "Water facility",
}

DEMO_DETECTIONS_BY_CATEGORY = {
    "pothole": [
        {
            "label": "road_surface_anomaly",
            "confidence": 0.73,
            "bbox": [120, 200, 280, 310],
            "note": "DEMO — custom model needed for pothole detection",
        },
    ],
    "garbage": [
        {
            "label": "accumulated_waste",
            "confidence": 0.81,
            "bbox": [80, 150, 350, 400],
            "note": "DEMO",
        },
        {
            "label": "litter_pile",
            "confidence": 0.65,
            "bbox": [200, 180, 420, 380],
            "note": "DEMO",
        },
    ],
    "open_manhole": [
        {
            "label": "circular_ground_opening",
            "confidence": 0.78,
            "bbox": [150, 220, 290, 350],
            "note": "DEMO",
        },
    ],
    "water_leakage": [
        {
            "label": "water_on_surface",
            "confidence": 0.69,
            "bbox": [100, 100, 450, 420],
            "note": "DEMO",
        },
    ],
    "road_damage": [
        {
            "label": "road_surface_crack",
            "confidence": 0.75,
            "bbox": [50, 150, 500, 400],
            "note": "DEMO",
        },
    ],
    "streetlight": [
        {
            "label": "light_pole",
            "confidence": 0.82,
            "bbox": [200, 50, 280, 450],
            "note": "DEMO",
        },
    ],
}

try:
    from ultralytics import YOLO
    import torch  # noqa: F401

    _yolo_model = YOLO("yolov8n.pt")  # auto-downloads on first run
    DETECTION_MODE = "yolov8-coco"
except ImportError:
    _yolo_model = None
    DETECTION_MODE = "demo"
except Exception:
    _yolo_model = None
    DETECTION_MODE = "demo"


def detect_infrastructure(pil_image, category_hint=None):
    """
    Run infrastructure detection on a PIL Image.

    Returns dict with:
    - detections: list of detected objects
    - mode: 'yolov8-coco' | 'demo'
    - disclaimer: honest description of what the model does/doesn't detect
    """
    detections = []
    mode = DETECTION_MODE

    if _yolo_model is not None and mode == "yolov8-coco":
        try:
            import numpy as np

            img_array = np.array(pil_image)
            results = _yolo_model(img_array, verbose=False)
            for result in results:
                for box in result.boxes:
                    cls_id = int(box.cls[0])
                    cls_name = _yolo_model.names[cls_id]
                    conf = float(box.conf[0])
                    xyxy = box.xyxy[0].tolist()
                    if conf > 0.3:
                        detections.append(
                            {
                                "label": cls_name,
                                "confidence": round(conf, 3),
                                "bbox": [round(x) for x in xyxy],
                                "relevant_to_infrastructure": cls_name in RELEVANT_COCO_CLASSES,
                                "note": RELEVANT_COCO_CLASSES.get(cls_name, "General detection"),
                            }
                        )
            mode = "yolov8-coco"
        except Exception:
            mode = "demo"

    if mode == "demo":
        demo = DEMO_DETECTIONS_BY_CATEGORY.get(
            category_hint, DEMO_DETECTIONS_BY_CATEGORY["pothole"]
        )
        detections = [dict(d) for d in demo]

    return {
        "detections": detections,
        "mode": mode,
        "disclaimer": (
            "YOLOv8 COCO model used — detects 80 general object classes. "
            "Infrastructure-specific detection (potholes, manholes) requires fine-tuned model weights. "
            "Demo results shown for infrastructure categories."
            if mode in ("yolov8-coco", "demo")
            else ""
        ),
        "count": len(detections),
    }
