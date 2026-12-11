import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  app.setGlobalPrefix('api/v1');
  app.use(cookieParser());
  app.enableCors({
    origin: config.get<string>('APP_ORIGIN')?.split(',') ?? true,
    credentials: true,
  });
  const port = Number(config.get<string>('PORT') ?? 3000);
  await app.listen(port, '127.0.0.1');
  console.log(`T-Via API: http://localhost:${port}/api/v1`);
}

void bootstrap();
