import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { defineAbilityFor, type Action, type AppAbility, type Subject } from './ability.factory.js';
import type { AuthenticatedUser, TokenPayload } from './authenticated-user.js';
import { POLICY } from './check-policy.decorator.js';
import { IS_PUBLIC } from './public.decorator.js';

export interface AuthenticatedRequest {
  headers: Record<string, string | string[] | undefined>;
  user?: AuthenticatedUser;
  ability?: AppAbility;
}

/**
 * Guard global: valida o token (401), monta as permissões do usuário e checa
 * a política da rota (403). O filtro por regional é aplicado de novo nas
 * consultas, então uma rota que esqueça a política ainda não vaza dados.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers['authorization'];
    const token = typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new UnauthorizedException('Token ausente.');

    let payload: TokenPayload;
    try {
      payload = await this.jwt.verifyAsync<TokenPayload>(token);
    } catch {
      throw new UnauthorizedException('Token inválido ou expirado.');
    }

    const user: AuthenticatedUser = { id: payload.sub, name: payload.name, role: payload.role, regional: payload.regional };
    const ability = defineAbilityFor(user);
    request.user = user;
    request.ability = ability;

    const policy = this.reflector.getAllAndOverride<{ action: Action; subject: Subject } | undefined>(POLICY, targets);
    if (policy && !ability.can(policy.action, policy.subject)) {
      throw new ForbiddenException('Seu papel não permite esta ação.');
    }
    return true;
  }
}
