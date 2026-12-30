from pathlib import Path

from ultralytics import YOLO


ROOT = Path(__file__).resolve().parent
DATASET = ROOT / "dataset"
DATA_YAML = DATASET / "data.yaml"
WEIGHTS = ROOT / "weights" / "yolo26n.pt"

IMAGE_SIZE = 640
EPOCHS = 100
BATCH_SIZE = 4
DEVICE = "cpu"


def check_files():
    """Проверяем структуру проекта перед запуском обучения."""
    required_paths = [
        DATA_YAML,
        DATASET / "train" / "images",
        DATASET / "train" / "labels",
        DATASET / "valid" / "images",
        DATASET / "valid" / "labels",
        DATASET / "test" / "images",
        DATASET / "test" / "labels",
    ]

    missing = [path for path in required_paths if not path.exists()]
    if missing:
        paths = "\n".join(str(path) for path in missing)
        raise FileNotFoundError(f"Не найдены нужные файлы или папки:\n{paths}")


def main():
    check_files()

    # Используем локальные веса преподавателя, если они скопированы в проект.
    # Иначе Ultralytics попробует найти или скачать yolo26n.pt.
    model_source = str(WEIGHTS) if WEIGHTS.exists() else "yolo26n.pt"

    print(f"Начинаем обучение. Начальные веса: {model_source}")
    print(f"Конфигурация датасета: {DATA_YAML}")

    model = YOLO(model_source)

    model.train(
    data=str(DATA_YAML),
    epochs=EPOCHS,
    imgsz=IMAGE_SIZE,
    batch=BATCH_SIZE,
    device=DEVICE,         
    patience=15,
    seed=42,


    plots=True,
    project=str(ROOT / "runs"),
    name="egg_detector",
)

    # best.pt выбирается по результатам проверки на valid.
    best_weights = Path(model.trainer.best)
    print(f"\nЛучшие веса сохранены: {best_weights}")

    # Проверяем лучшие веса на отложенной тестовой выборке.
    best_model = YOLO(str(best_weights))

    metrics = best_model.val(
        data=str(DATA_YAML),
        split="test",
        imgsz=IMAGE_SIZE,
        batch=BATCH_SIZE,
        device=DEVICE,
        workers=0,
        plots=True,
        project=str(ROOT / "runs"),
        name="egg_test",
    )

    print("\nОбщие метрики на test:")
    print(f"Precision: {metrics.box.mp:.3f}")
    print(f"Recall:    {metrics.box.mr:.3f}")
    print(f"mAP50:     {metrics.box.map50:.3f}")
    print(f"mAP50-95:  {metrics.box.map:.3f}")

    print("\nМетрики по классам:")
    for position, class_id in enumerate(metrics.box.ap_class_index):
        class_id = int(class_id)
        class_name = best_model.names[class_id]

        precision = metrics.box.p[position]
        recall = metrics.box.r[position]
        map50 = metrics.box.ap50[position]

        print(
            f"{class_name}: "
            f"Precision={precision:.3f}, "
            f"Recall={recall:.3f}, "
            f"mAP50={map50:.3f}"
        )

    # Дополнительно сохраняем test-фотографии с предсказанными рамками.
    best_model.predict(
        source=str(DATASET / "test" / "images"),
        conf=0.25,
        imgsz=IMAGE_SIZE,
        device=DEVICE,
        save=True,
        project=str(ROOT / "runs"),
        name="egg_predictions",
    )

    print("\nИзображения с предсказаниями сохранены в runs/egg_predictions.")


if __name__ == "__main__":
    main()