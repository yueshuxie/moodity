import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User, UserRole } from '../modules/user/entities/user.entity';
import { seedMoodScenes } from './mood-scene.seed';
import { seedPresetCatalog } from './preset-catalog.seed';

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT || '5432', 10),
  username: process.env.DATABASE_USER || 'emotion_music',
  password: process.env.DATABASE_PASSWORD || 'password',
  database: process.env.DATABASE_NAME || 'emotion_music',
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  synchronize: false,
});

async function seed() {
  console.log('🌱 Starting database seed...');

  await dataSource.initialize();
  console.log('✅ Database connected');

  const userRepository = dataSource.getRepository(User);

  // 创建管理员账号
  const adminExists = await userRepository.findOne({
    where: { email: 'admin@emotion.music' },
  });

  if (!adminExists) {
    const admin = userRepository.create({
      email: 'admin@emotion.music',
      passwordHash: await bcrypt.hash('admin123!', 12),
      name: '管理员',
      role: UserRole.ADMIN,
    });
    await userRepository.save(admin);
    console.log('✅ Admin user created: admin@emotion.music / admin123!');
  } else {
    console.log('ℹ️  Admin user already exists');
  }

  // 创建测试用户
  const testUserExists = await userRepository.findOne({
    where: { email: 'test@emotion.music' },
  });

  if (!testUserExists) {
    const testUser = userRepository.create({
      email: 'test@emotion.music',
      passwordHash: await bcrypt.hash('test123!', 12),
      name: '测试用户',
      role: UserRole.USER,
    });
    await userRepository.save(testUser);
    console.log('✅ Test user created: test@emotion.music / test123!');
  } else {
    console.log('ℹ️  Test user already exists');
  }

  await seedPresetCatalog(dataSource);
  console.log('✅ Preset catalog seeded');

  await seedMoodScenes(dataSource);
  console.log('✅ Mood scenes seeded');

  await dataSource.destroy();
  console.log('🌱 Database seed completed!');
}

seed().catch((error) => {
  console.error('❌ Seed failed:', error);
  process.exit(1);
});
