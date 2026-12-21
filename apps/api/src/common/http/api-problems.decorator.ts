import { applyDecorators } from '@nestjs/common';
import { ApiResponse, getSchemaPath } from '@nestjs/swagger';
import { STATUS_CODES } from 'node:http';
import { PROBLEM_JSON, ProblemDetails } from './problem-details.js';

const descriptions: Record<number, string> = {
  400: 'Requisição inválida',
  401: 'Token ausente, inválido ou expirado',
  403: 'O papel do usuário não permite a ação',
  404: 'Recurso inexistente ou de outra regional',
  409: 'Conflito com o estado atual do recurso',
  422: 'Regra de negócio violada',
};

/** Documenta as respostas de erro da rota, todas em Problem Details. */
export function ApiProblems(...statuses: number[]) {
  return applyDecorators(
    ...statuses.map((status) =>
      ApiResponse({
        status,
        description: descriptions[status] ?? STATUS_CODES[status],
        content: { [PROBLEM_JSON]: { schema: { $ref: getSchemaPath(ProblemDetails) } } },
      }),
    ),
  );
}
