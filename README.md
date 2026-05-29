# Паспорт OCR (прототип)

Распознавание страниц паспорта гражданина РФ через vision-модели [OpenRouter](https://openrouter.ai). Без базы данных — только Next.js на Vercel.

## Возможности

- Любые страницы / развороты (личные данные, регистрация, MRZ и т.д.)
- Выбор модели: Gemini 2.5 Pro, GPT-4.1, Claude Sonnet 4, Qwen2.5-VL-72B
- До 10 фото за один цикл
- На экране: поля, весь видимый текст, токены и ~$ за проход, thinking (если есть)
- Вход по паролю (`APP_PASSWORD`)

## Локальный запуск

```bash
npm install
cp .env.example .env.local
# Заполните OPENROUTER_API_KEY и APP_PASSWORD
npm run dev
```

Откройте [http://localhost:3000](http://localhost:3000) → редирект на `/login`.

## Деплой на Vercel

1. Репозиторий на GitHub (корень — этот проект).
2. [vercel.com](https://vercel.com) → Import Project → выберите репо.
3. **Settings → Environment Variables**:
   - `OPENROUTER_API_KEY` — ключ с openrouter.ai
   - `APP_PASSWORD` — пароль для входа
   - `FALLBACK_MODEL` (опционально) — например `openai/gpt-4.1`
4. Deploy.

`maxDuration` API OCR — 60 с (нужен Pro/Enterprise на Vercel для длинных запросов; на Hobby лимит 10 с — при таймауте уменьшите число фото или модель).

## Структура

```
app/
  page.tsx          — загрузка и результат
  login/            — форма пароля
  api/auth/         — cookie-сессия
  api/ocr/          — OpenRouter vision
components/         — UI
lib/                — модели, схема паспорта, OpenRouter
middleware.ts       — защита паролем
```

## Безопасность

Прототип: один общий пароль в env. Не храните реальные паспорта в публичном деплое без согласований. Ключ OpenRouter только на сервере.
