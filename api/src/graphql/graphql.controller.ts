import { BadRequestException, Controller, Post, Body, Req, UnauthorizedException, HttpCode, HttpStatus, } from '@nestjs/common';
import { graphql, buildSchema, parse, Kind, type DocumentNode, type SelectionSetNode } from 'graphql';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User } from '../database/schemas';
import { RegistrationsService } from '../registrations/registrations.service';
import { EventsService } from '../events/events.service';
import type { Request } from 'express';

const schema = buildSchema(`
  type Category { id: ID, name: String }
  type Event { id: ID!, title: String!, description: String!, startsAt: String!, endsAt: String!, capacity: Int!, confirmedCount: Int!, status: String!, category: Category }
  type EventPage { items: [Event!]!, page: Int!, limit: Int!, total: Int! }
  type RegistrationView { id: ID!, status: String!, registeredAt: String!, eventId: ID! }
  input EventsFilter { categoryId: ID, search: String, limit: Int }
  type Query { events(filter: EventsFilter, page: Int = 1): EventPage!, event(id: ID!): Event, myRegistrations(limit: Int = 20): [RegistrationView!]! }
`);
function mapEvent(value: any) {
  return { ...value, id: value._id?.toString() ?? value.id, startsAt: new Date(value.startsAt).toISOString(), endsAt: new Date(value.endsAt).toISOString(), category: value.categoryId ? { id: value.categoryId._id?.toString() ?? value.categoryId.toString(), name: value.categoryId.name ?? null } : null };
}
@Controller('graphql')
export class GraphqlController {
  constructor(private readonly events: EventsService, private readonly registrations: RegistrationsService, private readonly jwt: JwtService, @InjectModel(User.name) private readonly users: Model<User>) {}
  @Post()
  @HttpCode(HttpStatus.OK)
  async execute(@Body() body: { query?: string; variables?: Record<string, unknown> }, @Req() req: Request) {
    if (typeof body?.query !== 'string' || body.query.length > 12000) throw new BadRequestException('Некорректный GraphQL запрос');
    let document: DocumentNode;
    try {
      document = parse(body.query);
    } catch {
      throw new BadRequestException('Синтаксическая ошибка GraphQL запроса');
    }
    let fieldCount = 0;
    let maxDepth = 0;
    const fragments = new Map<string, SelectionSetNode>();
    for (const definition of document.definitions) {
      if (definition.kind === Kind.FRAGMENT_DEFINITION) {
        fragments.set(definition.name.value, definition.selectionSet);
      }
    }
    const measureDepth = (
      selectionSet: SelectionSetNode,
      depth: number,
      activeFragments: Set<string>,
    ): void => {
      maxDepth = Math.max(maxDepth, depth);
      for (const selection of selectionSet.selections) {
        if (selection.kind === Kind.FIELD) {
          fieldCount += 1;
          if (selection.selectionSet) measureDepth(selection.selectionSet, depth + 1, activeFragments);
        } else if (selection.kind === Kind.INLINE_FRAGMENT) {
          measureDepth(selection.selectionSet, depth, activeFragments);
        } else if (selection.kind === Kind.FRAGMENT_SPREAD) {
          const name = selection.name.value;
          const fragment = fragments.get(name);
          if (fragment && !activeFragments.has(name)) {
            const nextActive = new Set(activeFragments);
            nextActive.add(name);
            measureDepth(fragment, depth, nextActive);
          }
        }
      }
    };
    for (const definition of document.definitions) {
      if (definition.kind === Kind.OPERATION_DEFINITION) {
        measureDepth(definition.selectionSet, 1, new Set<string>());
      }
    }
    if (fieldCount > 80 || maxDepth > 5) {
      throw new BadRequestException('GraphQL запрос превышает ограничение глубины или количества полей');
    }
    const root = {
      events: async ({ filter, page }: { filter?: { categoryId?: string; search?: string; limit?: number }; page?: number }) => {
        const requestedPage = page ?? 1;
        const requestedLimit = filter?.limit ?? 20;
        if (!Number.isSafeInteger(requestedPage) || requestedPage < 1 || requestedPage > 100000) {
          throw new BadRequestException('Номер страницы должен быть целым числом от 1 до 100000');
        }
        if (!Number.isSafeInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) {
          throw new BadRequestException('Лимит должен быть целым числом от 1 до 100');
        }
        if (filter?.categoryId && !Types.ObjectId.isValid(filter.categoryId)) {
          throw new BadRequestException('Некорректный идентификатор категории');
        }
        if (filter?.search !== undefined && (typeof filter.search !== 'string' || filter.search.length > 100)) {
          throw new BadRequestException('Поисковая строка не должна превышать 100 символов');
        }
        const data = await this.events.list({
          categoryId: filter?.categoryId,
          search: filter?.search,
          limit: requestedLimit,
          page: requestedPage,
        });
        return { ...data, items: data.items.map(mapEvent) };
      },
      event: async ({ id }: { id: string }) => mapEvent(await this.events.getPublic(id)),
      myRegistrations: async ({ limit }: { limit?: number }, context: { req: Request }) => {
        const requestedLimit = limit ?? 20;
        if (!Number.isSafeInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) {
          throw new BadRequestException('Лимит личных регистраций должен быть от 1 до 100');
        }
        const token = context.req.headers.authorization?.replace(/^Bearer\s+/i, '');
        if (!token) throw new UnauthorizedException('Требуется авторизация');
        let payload: { sub: string };
        try { payload = await this.jwt.verifyAsync(token); } catch { throw new UnauthorizedException('Недействительный токен'); }
        if (!Types.ObjectId.isValid(payload.sub)) throw new UnauthorizedException('Недействительный токен');
        const user = await this.users.findOne({ _id: payload.sub, active: true }).lean();
        if (!user) throw new UnauthorizedException('Учетная запись недоступна');
        const list = await this.registrations.mine(user._id.toString(), requestedLimit);
        return list.map((item) => ({
          id: item._id.toString(),
          status: item.status,
          registeredAt: item.registeredAt.toISOString(),
          eventId: item.eventId && typeof item.eventId === 'object' && '_id' in item.eventId
            ? String((item.eventId as { _id: unknown })._id)
            : String(item.eventId),
        }));
      },
    };
    const result = await graphql({ schema, source: body.query, rootValue: root, contextValue: { req }, variableValues: body.variables });
    return result;
  }
}
