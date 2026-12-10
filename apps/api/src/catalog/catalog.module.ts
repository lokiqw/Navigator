import { Module } from '@nestjs/common';
import { AdminCatalogController, CatalogController, PartnerCatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';

@Module({
  controllers: [CatalogController, AdminCatalogController, PartnerCatalogController],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
