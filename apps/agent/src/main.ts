import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  configureApp(app);

  const configService = app.get(ConfigService);
  const port = Number(configService.get('PORT') ?? 3002);
  await app.listen(port);
}

await bootstrap();
