# От Express к NestJS: учебное сопоставление

В раннем варианте обработчик регистрации можно представить коротким Express-маршрутом с middleware:

```ts
router.post(
  '/events/:eventId/register',
  requireAuth,
  validateObjectIdParam('eventId'),
  async (req, res, next) => {
    try {
      const result = await registrationService.register(
        req.params.eventId,
        req.user.id,
      );
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  },
);
```

В основном сервере EventHub тот же сценарий разделён по ответственности:

| Express | NestJS в EventHub |
|---|---|
| `requireAuth` | `JwtAuthGuard` проверяет Bearer JWT и активную учётную запись. |
| Проверка роли | `RolesGuard` и декоратор `@Roles(UserRole.PARTICIPANT)`. |
| `validateObjectIdParam` | Проверка идентификатора в `RegistrationsService`; общая `ValidationPipe` проверяет DTO на входе. |
| callback маршрута | `RegistrationsController.register()` принимает HTTP-запрос и вызывает сервис. |
| `registrationService.register()` | `RegistrationsService.register()` выполняет транзакцию, меняет регистрацию, очередь, вместимость и историю. |
| `next(error)` / error middleware | Единый `HttpExceptionFilter` формирует безопасный JSON ошибки. |

Это сопоставление объясняет перенос одного маршрута, а не предлагает второй независимый backend. Реальные Express-маршруты вспомогательного процесса находятся в `report-service/src/index.ts`; `POST /summary` дополнительно использует Express middleware `requireInternalKey` для проверки внутреннего ключа.
