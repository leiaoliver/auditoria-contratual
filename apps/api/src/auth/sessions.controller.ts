import { Body, Controller, Header, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiProblems } from '../common/http/api-problems.decorator.js';
import { openApi } from '../common/http/openapi.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { TokenPayload } from './authenticated-user.js';
import { verifyPassword } from './password.js';
import { Public } from './public.decorator.js';

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

const sessionSchema = z.object({
  accessToken: z.string(),
  tokenType: z.literal('Bearer'),
  expiresIn: z.number().describe('segundos'),
  user: z.object({ name: z.string(), role: z.enum(['AUDITOR', 'VIEWER']), regional: z.string() }),
});

@ApiTags('sessions')
@Controller('sessions')
export class SessionsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  /**
   * Emite o token com papel e regional. A sessão não é guardada no servidor
   * (stateless), por isso a resposta é 200 e não 201 com Location.
   */
  @Post()
  @Public()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Autentica um usuário e devolve o token de acesso' })
  @ApiOkResponse({ schema: openApi(sessionSchema) })
  @ApiProblems(400, 401)
  async create(@Body({ schema: credentialsSchema }) body: z.infer<typeof credentialsSchema>) {
    const user = await this.prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    // Mesma resposta para e-mail inexistente e senha errada: não revela quem tem conta.
    if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }
    const payload: TokenPayload = { sub: user.id, name: user.name, role: user.role, regional: user.regional };
    const accessToken = await this.jwt.signAsync(payload);
    const decoded = this.jwt.decode<{ exp: number; iat: number }>(accessToken);
    return {
      accessToken,
      tokenType: 'Bearer' as const,
      expiresIn: decoded.exp - decoded.iat,
      user: { name: user.name, role: user.role, regional: user.regional },
    };
  }
}
