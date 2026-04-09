import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Music } from '../../modules/music/entities/music.entity';
import { StorageService } from '../../modules/storage/storage.service';

export interface AudioUploadJobData {
  musicId: string;
  audioUrl: string;
  tempFilePath?: string;
}

@Processor('audio-upload')
export class AudioUploadProcessor extends WorkerHost {
  private readonly logger = new Logger(AudioUploadProcessor.name);

  constructor(
    @InjectRepository(Music)
    private readonly musicRepository: Repository<Music>,
    private readonly storageService: StorageService,
  ) {
    super();
  }

  async process(job: Job<AudioUploadJobData>): Promise<any> {
    const { musicId, audioUrl, tempFilePath } = job.data;

    this.logger.log(`Processing audio upload job for music: ${musicId}`);

    const music = await this.musicRepository.findOne({
      where: { id: musicId },
    });

    if (!music) {
      throw new Error(`Music not found: ${musicId}`);
    }

    try {
      // TODO: 实现音频上传逻辑
      // 1. 下载临时文件（如果有）
      // 2. 转码（可选）
      // 3. 上传到对象存储
      // 4. 更新 CDN URL

      this.logger.log(`Audio upload completed for music: ${musicId}`);

      return { success: true };
    } catch (error) {
      this.logger.error(`Audio upload failed for music: ${musicId}`, error);
      throw error;
    }
  }
}
