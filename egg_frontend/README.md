# Ячейка — фронтенд проверки упаковки

React + Vite + Tailwind CSS. Интерфейс отправляет выбранное изображение в FastAPI endpoint `/detect` как `application/octet-stream` и показывает возвращённую картинку и счётчики.

## Запуск

1. Запусти FastAPI на `http://127.0.0.1:8000`.
2. Открой CMD в папке `egg_frontend`.
3. Выполни:

```cmd
npm install
npm run dev
```

4. Открой URL, который напечатает Vite, обычно `http://localhost:5173`.

Vite проксирует `/api/detect` на FastAPI `/detect`, поэтому для локальной разработки CORS отдельно настраивать не нужно.
