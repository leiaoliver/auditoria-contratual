import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Formato único de erro da API, no padrão RFC 9457 (Problem Details). */
export class ProblemDetails {
  @ApiProperty({ example: 'about:blank' })
  type: string;

  @ApiProperty({ example: 'Not Found' })
  title: string;

  @ApiProperty({ example: 404 })
  status: number;

  @ApiPropertyOptional({ example: 'Contrato não encontrado.' })
  detail?: string;

  @ApiProperty({ example: '/contracts/CT-001' })
  instance: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Erros de validação, um por campo.',
    example: ['competencia: Invalid ISO date'],
  })
  errors?: string[];
}

export const PROBLEM_JSON = 'application/problem+json';
