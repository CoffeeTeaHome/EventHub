# Модель данных EventHub

| Коллекция | Назначение | Основные связи/индексы |
|---|---|---|
| users | Учетные записи и роли | Уникальный нормализованный email |
| categories | Справочник категорий | parent_id -> Category |
| events | Мероприятия | organizerId -> User; categoryId -> Category; каталоговый индекс |
| registrations | Регистрации и статусы | eventId -> Event; userId -> User; уникальный активный (eventId,userId) |
| waitlist | Очередь ожидания | eventId -> Event; registrationId -> Registration; FIFO индекс |
| attendance | Отметки посещения | registrationId -> Registration; уникальная отметка на регистрацию |
| registration_history | История переходов | регистрация/событие/пользователь; индекс по времени |

Даты хранятся как UTC Date и отображаются с часовым поясом Asia/Almaty. Ссылки реализованы ObjectId. MongoDB не обеспечивает внешние ключи, поэтому связанные документы проверяются сервисом.


## Переходы регистрации

| Событие | Из | В | Изменения |
|---|---|---|---|
| Регистрация при свободном месте | Нет записи | CONFIRMED | Registration + Event.confirmedCount + history |
| Регистрация при полной вместимости | Нет записи | WAITLISTED | Registration + Waitlist + history |
| Отмена подтверждённой при пустой очереди | CONFIRMED | CANCELLED | Registration.active=false; Event.confirmedCount-1; history |
| Отмена подтверждённой при непустой очереди | CONFIRMED | CANCELLED; первый WAITLISTED -> CONFIRMED | Registration + Waitlist + следующая Registration + history; confirmedCount не меняется |
| Отмена ожидающего | WAITLISTED | CANCELLED | Registration.active=false; Waitlist.CANCELLED; history |

`Event.guardVersion` изменяется в той же транзакции до проверки вместимости. Все конкурирующие регистрации на одно мероприятие тем самым конфликтуют на общем документе Event; уникальный частичный индекс по `{eventId,userId}` при `active:true` служит дополнительной защитой от повторной активной регистрации.
