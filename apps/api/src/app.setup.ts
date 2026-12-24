import { INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export function configureApp(app: INestApplication): void {
  const configService = app.get(ConfigService);
  const corsOrigin = configService.get<string>('CORS_ORIGIN') ?? 'http://localhost:3000';
  const origins = corsOrigin.split(',').map((origin) => origin.trim());

  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableCors({
    origin: origins,
  });
}
