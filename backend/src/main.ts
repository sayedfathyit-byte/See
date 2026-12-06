import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const envOrigins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
    : [];
  if (process.env.NODE_ENV === 'production' && envOrigins.length === 0) {
    throw new Error('CORS_ORIGINS must list the production web origins');
  }
  const allowedOrigins: boolean | string[] =
    process.env.NODE_ENV === 'production'
      ? [...new Set([...envOrigins, 'https://localhost', 'capacitor://localhost'])]
      : true;

  const app = await NestFactory.create(AppModule, {
    cors: { origin: allowedOrigins, credentials: true },
  });

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.setGlobalPrefix('api/v1');

  app.getHttpAdapter().get('/api/v1/health', (_req: any, res: any) => {
    res.status(200).json({ ok: true, status: 'healthy', timestamp: new Date().toISOString() });
  });

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: false }));

  if (process.env.NODE_ENV !== 'production' || process.env.ENABLE_SWAGGER === 'true') {
    const config = new DocumentBuilder().setTitle('SEEChat API').setVersion('1.0.0').addBearerAuth().build();
    SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
  }

  const PORT = process.env.PORT || 3000;
  await app.listen(PORT, '0.0.0.0');
  console.log(`\n✅ SEEChat API running on: http://localhost:${PORT}/api/v1\n`);
}
bootstrap();
