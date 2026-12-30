import base64
import math
from io import BytesIO
from pathlib import Path
from fastapi.staticfiles import StaticFiles
import uvicorn
from fastapi import Body, FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from PIL import Image, ImageOps, UnidentifiedImageError
from ultralytics import YOLO


ROOT = Path(__file__).resolve().parent
WEIGHTS = ROOT / "weights" / "best.pt"

if not WEIGHTS.exists():
    raise FileNotFoundError(
        f"Не найдены веса модели: {WEIGHTS}\n"
        "Положи best.pt в папку egg_detection/weights."
    )

# Модель загружается один раз при запуске сервера.
model = YOLO(str(WEIGHTS))

app = FastAPI(title="Детектирование яиц и пустых ячеек")


@app.get("/api/health")
def home():
    return {
        "message": "Сервер детектирования яиц работает",
        "docs": "/docs",
        "classes": model.names,
    }

@app.post("/api/detect")
@app.post("/detect")
def detect(
    photo: bytes = Body(media_type="application/octet-stream"),
    confidence: float = Query(default=0.25, ge=0.01, le=1.0),
    calibration_pixels: float | None = Query(default=None, gt=0),
    calibration_cm: float | None = Query(default=None, gt=0),
):
    if not photo:
        raise HTTPException(status_code=400, detail="Фото не передано.")
    if (calibration_pixels is None) != (calibration_cm is None):
        raise HTTPException(status_code=400, detail="Для измерения нужны расстояние в пикселях и сантиметрах.")
    pixels_per_cm = None
    if calibration_pixels is not None:
        pixels_per_cm = calibration_pixels / calibration_cm
        if not math.isfinite(pixels_per_cm) or pixels_per_cm <= 0:
            raise HTTPException(status_code=400, detail="Некорректный масштаб измерения.")

    try:
        with Image.open(BytesIO(photo)) as source:
            image = ImageOps.exif_transpose(source).convert("RGB")
    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(
            status_code=400,
            detail="Не удалось открыть фото. Передай файл JPG или PNG.",
        ) from None

    # YOLO находит объекты и рисует рамки.
    result = model.predict(
        source=image,
        conf=confidence,
        imgsz=640,
        verbose=False,
    )[0]

    counts = {"egg": 0, "empty": 0}
    detections = []

    for box in result.boxes:
        class_id = int(box.cls.item())
        class_name = str(model.names[class_id]).lower()
        score = float(box.conf.item())
        x1, y1, x2, y2 = box.xyxy[0].tolist()
        width_px = max(0.0, x2 - x1)
        height_px = max(0.0, y2 - y1)

        counts[class_name] = counts.get(class_name, 0) + 1

        detection = {
            "class": class_name,
            "confidence": round(score, 3),
            "box": {
                "x1": round(x1, 1),
                "y1": round(y1, 1),
                "x2": round(x2, 1),
                "y2": round(y2, 1),
            },
        }
        if class_name == "egg":
            detection["size_px"] = {
                "width": round(width_px, 1),
                "height": round(height_px, 1),
            }
            if pixels_per_cm is not None:
                detection["size_cm"] = {
                    "width": round(width_px / pixels_per_cm, 2),
                    "height": round(height_px / pixels_per_cm, 2),
                }
        detections.append(detection)

    # result.plot() возвращает изображение в BGR; Pillow ожидает RGB.
    annotated = Image.fromarray(result.plot()[:, :, ::-1])
    output = BytesIO()
    annotated.save(output, format="JPEG")

    return {
        "total_detections": len(detections),
        "counts": counts,
        "detections": detections,
        "pixels_per_cm": round(pixels_per_cm, 3) if pixels_per_cm is not None else None,
        "image_base64": base64.b64encode(output.getvalue()).decode("ascii"),
    }

FRONTEND_DIR = ROOT / "egg_frontend" / "dist"

if FRONTEND_DIR.exists():
    app.mount(
        "/",
        StaticFiles(directory=FRONTEND_DIR, html=True),
        name="frontend",
    )

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000)
