import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ProblemDetails } from './common/http/problem-details.js';

export const SWAGGER_PATH = 'docs';

/**
 * Publica a documentação OpenAPI em /docs (JSON em /docs-json). Guards não
 * protegem essas rotas, então elas não sobem em produção.
 */
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Auditoria Contratual')
    .setDescription(
      'BFF do cockpit de auditoria: exceções, linha do tempo do contrato, decisões e assistente Q&A. ' +
        'Todos os erros seguem o formato Problem Details (RFC 9457).',
    )
    .setVersion('0.1.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
    .build();

  const documentFactory = () =>
    SwaggerModule.createDocument(app, config, { extraModels: [ProblemDetails] });

  SwaggerModule.setup(SWAGGER_PATH, app, documentFactory, {
    jsonDocumentUrl: `${SWAGGER_PATH}-json`,
  });
}
