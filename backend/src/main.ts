import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Libera o site (GitHub Pages ou localhost) a chamar a API. Restrinja com CORS_ORIGIN em produção.
  app.enableCors({ origin: process.env.CORS_ORIGIN?.split(',') ?? true });
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`Honkai Relics API em http://localhost:${port}/api/health`);
}
bootstrap();
