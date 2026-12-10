# Матрица соответствия ТЗ EventHub

Матрица показывает, где находится соответствующая реализация. Она не подменяет фактический запуск: перед сдачей нужно выполнить команды сборки и тестов на рабочем компьютере и зафиксировать их результат.

| Требование ТЗ | Реализация в проекте | Статус исходников |
|---|---|---|
| Next.js + TypeScript + CSS | `web/` | Страницы основных сценариев и адаптивные стили включены |
| NestJS + Express adapter | `api/src/main.ts`, `docs/express-to-nest.md` | Явно используется `ExpressAdapter`; приложено сопоставление учебного Express middleware и NestJS controller/service |
| MongoDB + Mongoose | `api/src/database/schemas.ts` | Семь коллекций, ObjectId-ссылки, вложенный объект и индексы |
| Auth register/login/logout/me | `api/src/auth/` | Маршруты и JWT на 60 минут включены |
| Роли и владелец объекта | `RolesGuard`, сервисы событий/отчётов/посещения | Проверка на сервере включена |
| REST и OpenAPI | `api/src/main.ts`, контроллеры | Swagger UI включён по `/api/docs` |
| Каталог, поиск, фильтр, страницы | `EventsModule`, `web/src/components/event-catalog.tsx` | Включено |
| Создание/редактирование/публикация | `EventsModule` | Включено, редактирование проверяет `version` |
| Регистрация, очередь FIFO, отмена и продвижение | `RegistrationsModule` | Транзакции и общий `guardVersion` включены |
| Посещение | `AttendanceModule` | Уникальная отметка на регистрацию включена |
| Очередь организатора и мои регистрации | `EventsModule`, `RegistrationsModule`, страницы web | Включено |
| Socket.IO | `api/src/realtime/`, `web/src/lib/socket.ts` | Пользовательские и event rooms; уведомления участнику и организатору включены |
| CSV-поток | `ReportsController` | MongoDB cursor + Readable stream, backpressure через `pipe`, formula escaping |
| Отчёты | `ReportsModule` | Заполняемость и регистрации/посещения по категориям включены |
| Кеш | `CacheService` | TTL 30 секунд, максимум 100 ключей, очистка после изменения |
| GraphQL Query | `GraphqlController` | `events`, `event`, закрытый `myRegistrations`; ограничение размера/глубины |
| Prisma read-only | `api/prisma-read/` | Изолированное чтение `categories` через Prisma 6.19 и сравнение результата с Mongoose |
| Express report-service | `report-service/` | `/health`, внутренний ключ, ограничение 5000 фактов, `/summary` |
| Seed | `api/src/seed.ts` | 5 демонстрационных пользователей, 4 категории с примером parent-child, 11 событий, 30 связанных регистраций и отметки посещения |
| Автоматические тесты | `api/src/common/domain.spec.ts`, `api/test/app.e2e-spec.ts` | 6 unit и 20 HTTP/GraphQL интеграционных сценариев описаны в исходниках; нужно выполнить локально |
| Индексный эксперимент | `api/src/explain.ts` | Отдельная временная коллекция из 1000 документов, `explain` до/после индекса |
| Документация и защита | `README.md`, `docs/` | Схема, матрица, примеры API, runbook, отчёт на 8 страниц и презентация на 10 слайдов включены |

## Условия для предзащиты

1. Установить зависимости и получить `package-lock.json` командой `npm install`.
2. Запустить `START_EVENTHUB.bat`, убедиться, что открываются сайт, API и report-service.
3. В двух браузерных профилях пройти сценарий `CONFIRMED -> WAITLISTED -> CONFIRMED`.
4. Показать отказ при повторной регистрации или запросе без авторизации.
5. Выполнить `npm test` и `npm run test:integration`; интеграционные тесты используют только `eventhub_ready_test`.
6. Подготовить реальные сведения о вкладе каждого из двух студентов: их нельзя достоверно определить из исходников.

## Ограничение проверки архива в среде сборки

Архив подготовлен без `node_modules`. В среде подготовки npm registry не отвечал на DNS-запросы, поэтому полная установка npm-зависимостей и production build не были выполнены здесь. Первый запуск `START_EVENTHUB.bat` установит зависимости; после установки создайте и сохраните корневой `package-lock.json` командой `npm install`. Архив не содержит lock-файл, поскольку npm registry был недоступен в среде подготовки. Не считать исходники или наличие тестов доказательством успешного исполнения до локальной проверки.
