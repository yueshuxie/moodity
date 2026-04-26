import { NestFactory } from '@nestjs/core';
import { ValidationPipe, RequestMethod } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // 全局前缀
  app.setGlobalPrefix(process.env.API_PREFIX || 'api', {
    exclude: [
      { path: 's/:token', method: RequestMethod.GET },
      { path: 's/:token/og', method: RequestMethod.GET },
      { path: 'meta/share/:token', method: RequestMethod.GET },
      { path: 'meta/share/:token/og', method: RequestMethod.GET },
    ],
  });

  // CORS 配置
  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3001'],
    credentials: true,
  });

  // 全局验证管道
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Swagger 文档
  const config = new DocumentBuilder()
    .setTitle('情绪音乐 API')
    .setDescription('情绪型 AI 音乐生成应用后端 API 文档')
    .setVersion('1.0.0')
    .addBearerAuth()
    .addTag('认证', '用户认证相关接口：注册、登录、登出、令牌刷新')
    .addTag('灵感值', '灵感值管理、推荐码、任务中心')
    .addTag('用户', '用户信息管理、粉丝/关注列表')
    .addTag('音乐', '音乐生成、音乐库管理、分享与发布')
    .addTag('社交', '共鸣、收藏、关注等社交功能')
    .addTag('版权', '钱包绑定、版权声明、版权发布')
    .addTag('存储', '文件上传、预签名 URL')
    .addTag('后台管理', '管理员专用接口：仪表盘、举报管理、内容审核、用户管理、任务监控、成本统计')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  // 提供 OpenAPI JSON 端点
  const httpAdapter = app.getHttpAdapter();
  httpAdapter.get('/api/openapi.json', (req: any, res: any) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(document);
  });

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`🚀 Application is running on: http://localhost:${port}/${process.env.API_PREFIX}`);
  console.log(`📚 API Documentation: http://localhost:${port}/api/docs`);
  console.log(`📄 OpenAPI JSON: http://localhost:${port}/api/openapi.json`);
}

bootstrap();
