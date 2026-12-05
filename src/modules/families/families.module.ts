import { Module } from '@nestjs/common';
import { FamiliesController } from './controllers/families.controller';
import { FamiliesService } from './services/families.service';

@Module({
  controllers: [FamiliesController],
  providers: [FamiliesService],
  exports: [FamiliesService],
})
export class FamiliesModule {}
