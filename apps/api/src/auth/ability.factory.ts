import { AbilityBuilder, createMongoAbility, type MongoAbility } from '@casl/ability';
import type { AuthenticatedUser } from './authenticated-user.js';

export type Action = 'read' | 'decide' | 'review' | 'ask';
export type Subject = 'Contract' | 'AuditException' | 'ContractEvent';
export type AppAbility = MongoAbility<[Action, Subject | ({ regional: string } & { __type: Subject })]>;

/**
 * Permissões declaradas uma vez. O papel define as ações (RBAC) e a regional
 * do usuário restringe os registros (ABAC). A mesma regra alimenta o guard e
 * o filtro das consultas (regionalFilter).
 */
export function defineAbilityFor(user: AuthenticatedUser): AppAbility {
  const { can, build } = new AbilityBuilder<AppAbility>(createMongoAbility);
  const own = { regional: user.regional };

  can('read', ['Contract', 'AuditException', 'ContractEvent'], own);
  can('ask', 'Contract', own);

  if (user.role === 'AUDITOR') {
    can('decide', 'AuditException', own);
    can('review', 'ContractEvent', own);
  }

  return build({ detectSubjectType: (object) => (object as { __type: Subject }).__type });
}

/**
 * Converte as regras da ação em filtro de regional para o Prisma. Sem regra,
 * o filtro não casa com nada: a ausência de permissão nunca vira acesso total.
 */
export function regionalFilter(ability: AppAbility, action: Action, subject: Subject): { regional: { in: string[] } } {
  const regionals = ability
    .rulesFor(action, subject)
    .filter((rule) => !rule.inverted)
    .map((rule) => (rule.conditions as { regional?: string } | undefined)?.regional)
    .filter((regional): regional is string => typeof regional === 'string');
  return { regional: { in: [...new Set(regionals)] } };
}

/** Marca um registro com o tipo para a checagem por instância. */
export function asSubject<T extends { regional: string }>(type: Subject, record: T) {
  return { ...record, __type: type };
}
