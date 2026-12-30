// src/App.jsx
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CircleHelp,
  Egg,
  FileImage,
  ImagePlus,
  LoaderCircle,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";

const MAX_FILE_SIZE = 15 * 1024 * 1024;

function CountCard({ label, count, tone, icon: Icon }) {
  const toneStyles = {
    green: "bg-[#edf5ef] text-[#276344]",
    amber: "bg-[#f7f2e7] text-[#927033]",
    neutral: "bg-[#f3f5f2] text-[#526056]",
  };

  return (
    <div className={`rounded-2xl p-4 ${toneStyles[tone]}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-medium text-[#748078]">{label}</span>
        <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
      </div>
      <div className="mt-3 text-3xl font-semibold tracking-[-0.06em] text-[#202a23]">
        {count}
      </div>
    </div>
  );
}

function App() {
  const inputRef = useRef(null);
  const photoRef = useRef(null);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [result, setResult] = useState(null);
  const [confidence, setConfidence] = useState(0.25);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [calibrationPoints, setCalibrationPoints] = useState([]);
  const [referenceCm, setReferenceCm] = useState("");

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return undefined;
    }

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function chooseFile(nextFile) {
    setError("");
    setResult(null);
    setCalibrationPoints([]);

    if (!nextFile) return;

    if (!nextFile.type.startsWith("image/")) {
      setError("Выбери изображение в формате JPG или PNG.");
      return;
    }

    if (nextFile.size > MAX_FILE_SIZE) {
      setError("Файл слишком большой. Максимальный размер — 15 МБ.");
      return;
    }

    setFile(nextFile);
  }

  function clearFile() {
    setFile(null);
    setResult(null);
    setError("");
    setCalibrationPoints([]);
    setReferenceCm("");
    if (inputRef.current) inputRef.current.value = "";
  }

  async function analyzeImage() {
    if (!file) return;

    if (calibrationPoints.length !== 2 || !(Number(referenceCm) > 0)) {
      setError("Отметь два деления линейки и введи расстояние между ними в сантиметрах.");
      return;
    }

    const [first, second] = calibrationPoints;
    const calibrationPixels = Math.hypot(second.x - first.x, second.y - first.y);
    if (calibrationPixels < 2) {
      setError("Точки слишком близко друг к другу. Выбери деления подальше.");
      return;
    }

    setIsLoading(true);
    setError("");
    setResult(null);

    try {
      const params = new URLSearchParams({
        confidence: String(confidence),
        calibration_pixels: String(calibrationPixels),
        calibration_cm: String(Number(referenceCm)),
      });
      const response = await fetch(`/api/detect?${params}`, {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: file,
      });

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.detail || "Не удалось обработать изображение.");
      }

      setResult(payload);
    } catch (requestError) {
      setError(
        requestError.message ||
          "Не удалось подключиться к серверу. Проверь, запущен ли FastAPI на порту 8000.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  function onDrop(event) {
    event.preventDefault();
    setIsDragging(false);
    chooseFile(event.dataTransfer.files?.[0]);
  }

  function markCalibrationPoint(event) {
    const image = photoRef.current;
    if (!image?.naturalWidth || !image?.naturalHeight) return;
    const rect = image.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    setCalibrationPoints((points) => [
      ...(points.length === 2 ? [] : points),
      { x: x * image.naturalWidth, y: y * image.naturalHeight, xRatio: x, yRatio: y },
    ]);
    setResult(null);
    setError("");
  }

  const counts = result?.counts ?? {};
  const eggCount = counts.egg ?? 0;
  const emptyCount = counts.empty ?? counts.empty_cell ?? 0;
  const totalCount = eggCount + emptyCount;
  const annotatedImage = result?.image_base64
    ? `data:image/jpeg;base64,${result.image_base64}`
    : "";

  return (
    <div className="min-h-screen bg-[#f6f7f3] text-[#202a23]">
      <main
        id="top"
        className="mx-auto max-w-6xl px-5 pb-16 pt-10 sm:px-8 sm:pt-12"
      >
        <section className="mb-9 flex flex-col justify-between gap-5 md:mb-11 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <h1 className="text-4xl font-semibold leading-[1.05] tracking-[-0.065em] text-[#1d2921] sm:text-5xl">
              Упаковка под контролем.
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-7 text-[#738078]">
              Загрузи фото — модель найдёт яйца и отметит свободные ячейки.
              Результат появится прямо здесь.
            </p>
          </div>

          <div className="hidden items-center gap-2 pb-1 text-xs text-[#8a938c] md:flex">
            <span className="grid size-6 place-items-center rounded-full bg-white text-[#53715c] shadow-sm">
              1
            </span>
            <span>Фото</span>
            <span className="mx-1 h-px w-7 bg-[#dce2dc]" />
            <span className="grid size-6 place-items-center rounded-full bg-white text-[#53715c] shadow-sm">
              2
            </span>
            <span>Анализ</span>
          </div>
        </section>

        <section className="grid gap-5 lg:grid-cols-[0.92fr_1.08fr]">
          <div className="rounded-[26px] bg-white p-5 shadow-[0_14px_42px_-34px_rgba(27,48,33,0.35)] sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#99a19a]">ШАГ 01</p>
                <h2 className="mt-1 text-lg font-semibold tracking-[-0.035em]">
                  Фотография упаковки
                </h2>
              </div>

              {file && (
                <button
                  type="button"
                  onClick={clearFile}
                  className="grid size-9 place-items-center rounded-xl border border-[#e9ece8] text-[#88938a] transition hover:bg-[#f5f7f4] hover:text-[#34493a]"
                  aria-label="Убрать выбранное фото"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png"
              className="hidden"
              onChange={(event) => chooseFile(event.target.files?.[0])}
            />

            {file ? (
              <div className="overflow-hidden rounded-[20px] bg-[#f6f7f4]">
                <div className="flex min-h-[300px] items-center justify-center p-3 sm:min-h-[330px]">
                  <div className="relative inline-block max-w-full">
                    <img
                      ref={photoRef}
                      src={previewUrl}
                      alt="Выбранная упаковка яиц; нажми на два деления линейки"
                      onClick={markCalibrationPoint}
                      className="block max-h-[320px] max-w-full cursor-crosshair rounded-xl"
                    />
                    {calibrationPoints.map((point, index) => (
                      <span
                        key={index}
                        className="pointer-events-none absolute grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-[#244f37] text-xs font-bold text-white shadow"
                        style={{ left: `${point.xRatio * 100}%`, top: `${point.yRatio * 100}%` }}
                      >
                        {index + 1}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3 bg-white px-4 py-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#f1f5f0] text-[#547c5f]">
                    <FileImage size={17} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-[#3c4a40]">
                      {file.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#9aa29b]">
                      {(file.size / (1024 * 1024)).toFixed(2)} МБ
                    </p>
                  </div>

                  <Check
                    size={16}
                    className="text-[#4d9565]"
                    aria-label="Файл готов"
                  />
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={onDrop}
                className={`flex min-h-[330px] w-full flex-col items-center justify-center rounded-[20px] border border-dashed px-5 text-center transition ${
                  isDragging
                    ? "border-[#5c9b6b] bg-[#eef7ef]"
                    : "border-[#d9e1d9] bg-[#fafbf9] hover:border-[#8db69a] hover:bg-[#f6faf6]"
                }`}
              >
                <span className="mb-4 grid size-[58px] place-items-center rounded-[19px] bg-white text-[#4c805a] shadow-sm">
                  {isDragging ? (
                    <ImagePlus size={24} />
                  ) : (
                    <Upload size={23} strokeWidth={1.7} />
                  )}
                </span>

                <span className="text-sm font-semibold text-[#34443a]">
                  {isDragging ? "Отпусти фото здесь" : "Перетащи фото сюда"}
                </span>
                <span className="mt-2 text-xs text-[#9aa39b]">
                  или выбери файл на устройстве
                </span>
                <span className="mt-5 rounded-xl bg-[#244f37] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1d432e]">
                  Выбрать фото
                </span>
                <span className="mt-4 text-[10px] tracking-wide text-[#a6ada7]">
                  JPG или PNG · до 15 МБ
                </span>
              </button>
            )}

            <div className="mt-5 rounded-2xl bg-[#f8f9f6] p-4">
              <p className="text-xs font-medium text-[#59675d]">Масштаб для измерения яиц</p>
              <p className="mt-1 text-xs leading-5 text-[#748078]">
                Нажми на фото на два деления линейки, затем введи расстояние между ними.
                Повторный клик после второй точки начнёт выбор заново.
              </p>
              <label className="mt-3 block text-xs text-[#59675d]" htmlFor="reference-cm">
                Расстояние между делениями, см
              </label>
              <input
                id="reference-cm"
                type="number"
                min="0.01"
                step="any"
                value={referenceCm}
                onChange={(event) => { setReferenceCm(event.target.value); setResult(null); }}
                className="mt-1 w-full rounded-xl border border-[#d9e1d9] bg-white px-3 py-2 text-sm"
                placeholder="Например, 5"
              />
              <p className="mt-2 text-xs text-[#748078]">Отмечено точек: {calibrationPoints.length} из 2</p>
            </div>

            <div className="mt-5 rounded-2xl bg-[#f8f9f6] p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-medium text-[#59675d]">
                  <ScanLine size={15} className="text-[#78917d]" />
                  Порог уверенности
                </div>
                <span className="rounded-lg bg-white px-2 py-1 text-xs font-semibold tabular-nums text-[#4b6952]">
                  {Math.round(confidence * 100)}%
                </span>
              </div>

              <input
                type="range"
                min="5"
                max="90"
                step="5"
                value={Math.round(confidence * 100)}
                onChange={(event) =>
                  setConfidence(Number(event.target.value) / 100)
                }
                className="h-1.5 w-full cursor-pointer accent-[#4f8d60]"
                aria-label="Порог уверенности модели"
              />

              <div className="mt-2 flex justify-between text-[10px] text-[#a0a8a1]">
                <span>Больше находок</span>
                <span>Меньше ложных рамок</span>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-[#f1d8d2] bg-[#fff7f4] p-3 text-xs leading-5 text-[#a14d3c]"
              >
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={analyzeImage}
              disabled={!file || isLoading}
              className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-[15px] bg-[#244f37] px-4 text-sm font-semibold text-white shadow-[0_8px_18px_-12px_rgba(28,78,48,0.8)] transition hover:bg-[#1d432e] disabled:cursor-not-allowed disabled:bg-[#aab8ac] disabled:shadow-none"
            >
              {isLoading ? (
                <>
                  <LoaderCircle size={17} className="animate-spin" />
                  Анализирую фото…
                </>
              ) : (
                <>
                  <ScanLine size={17} />
                  Найти яйца и пустые ячейки
                  <ArrowUpRight size={16} className="ml-auto opacity-70" />
                </>
              )}
            </button>
          </div>

          <div className="rounded-[26px] bg-white p-5 shadow-[0_14px_42px_-34px_rgba(27,48,33,0.35)] sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#99a19a]">ШАГ 02</p>
                <h2 className="mt-1 text-lg font-semibold tracking-[-0.035em]">
                  Результат анализа
                </h2>
              </div>

              {result && (
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#e9ece8] px-3 py-2 text-[11px] font-medium text-[#7d8980] transition hover:bg-[#f5f7f4] hover:text-[#34493a]"
                >
                  <RotateCcw size={13} />
                  Скрыть
                </button>
              )}
            </div>

            {result ? (
              <>
                <div className="relative overflow-hidden rounded-[20px] bg-[#f6f7f4]">
                  <img
                    src={annotatedImage}
                    alt="Результат детектирования: рамки вокруг найденных яиц и пустых ячеек"
                    className="max-h-[390px] min-h-[240px] w-full object-contain p-2"
                  />
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1.5 text-[10px] font-medium text-[#54715b] shadow-sm backdrop-blur">
                    <ShieldCheck size={13} />
                    Анализ завершён
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2.5 sm:gap-3">
                  <CountCard
                    label="Всего объектов"
                    count={totalCount}
                    tone="neutral"
                    icon={ScanLine}
                  />
                  <CountCard
                    label="Яиц"
                    count={eggCount}
                    tone="green"
                    icon={Egg}
                  />
                  <CountCard
                    label="Пустых ячеек"
                    count={emptyCount}
                    tone="amber"
                    icon={CircleHelp}
                  />
                </div>

                <div className="mt-4 flex items-center justify-between rounded-2xl bg-[#fafbf9] px-4 py-3 text-xs">
                  <span className="text-[#8b948d]">Найдено моделью</span>
                  <span className="font-semibold tabular-nums text-[#4d5b50]">
                    {result.total_detections ??
                      result.detections?.length ??
                      totalCount}{" "}
                    объектов
                  </span>
                </div>
                <div className="mt-4 rounded-2xl bg-[#fafbf9] p-4 text-xs leading-5">
                  <p className="font-semibold text-[#3c4a40]">Размеры рамок яиц</p>
                  <p className="mt-1 text-[#748078]">Оценка видимых габаритов по фото; не фактическая длина или объём яйца.</p>
                  <p className="mt-1 text-[#748078]">Масштаб: {result.pixels_per_cm} пикс./см</p>
                  {(result.detections || []).filter((item) => item.class === "egg").map((item, index) => (
                    <p key={index} className="mt-2 text-[#3c4a40]">
                      Яйцо {index + 1}: {item.size_cm?.width} × {item.size_cm?.height} см
                      <span className="text-[#8b948d]"> ({item.size_px?.width} × {item.size_px?.height} пикс.)</span>
                    </p>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex min-h-[470px] flex-col items-center justify-center rounded-[20px] bg-[#fafbf9] px-6 text-center sm:min-h-[500px]">
                <span className="relative mb-5 grid size-[76px] place-items-center rounded-[25px] bg-white text-[#62836a] shadow-sm">
                  <Egg size={30} strokeWidth={1.5} />
                  <span className="absolute -bottom-1 -right-1 grid size-7 place-items-center rounded-xl bg-[#eaf4ec] text-[#4c8158]">
                    <ScanLine size={14} />
                  </span>
                </span>

                <h3 className="text-sm font-semibold text-[#526057]">
                  Здесь появится результат
                </h3>
                <p className="mt-2 max-w-[260px] text-xs leading-5 text-[#9aa39b]">
                  Загрузи фото упаковки и запусти анализ, чтобы увидеть
                  найденные объекты.
                </p>

                <div className="mt-6 flex items-center gap-2 rounded-full bg-white px-3 py-2 text-[10px] text-[#879289]">
                  <span className="size-1.5 rounded-full bg-[#a7c7ae]" />
                  Поддерживаются JPG и PNG
                </div>
              </div>
            )}
          </div>
        </section>

        <footer className="mt-7 flex flex-col items-center justify-between gap-3 px-1 text-[11px] text-[#9aa39b] sm:flex-row">
          <p>Детектирование выполнено локальной моделью YOLO.</p>
          <p className="flex items-center gap-1.5">
            <ShieldCheck size={13} /> Фото обрабатывается на твоём компьютере
          </p>
        </footer>
      </main>
    </div>
  );
}

export default App;
