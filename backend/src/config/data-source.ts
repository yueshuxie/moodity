import { join } from 'path';
import { DataSource, DataSourceOptions } from 'typeorm';

const migrationsGlob = join(__dirname, '../../migrations_current/*{.ts,.js}');

const options: DataSourceOptions = {
  type: 'postgres',
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT || '5432', 10),
  username: process.env.DATABASE_USER || 'emotion_music',
  password: process.env.DATABASE_PASSWORD || 'password',
  database: process.env.DATABASE_NAME || 'emotion_music',
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  migrations: [migrationsGlob],
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
};

export const AppDataSource = new DataSource(options);
