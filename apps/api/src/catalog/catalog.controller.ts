import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { listCities, listRegions } from './geo';
import { SUBJECTS } from './subjects';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ZodPipe } from '../common/zod.pipe';
import { AuthUser, OpportunityInput, OpportunityInputSchema } from '@tvia/contracts';

@Controller('opportunities')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list(
    @Query('q') q?: string,
    @Query('type') type?: string,
    @Query('format') format?: string,
    @Query('maxCost') maxCost?: string,
    @Query('educationLevel') educationLevel?: string,
    @Query('region') region?: string,
    @Query('sort') sort?: string,
    @Query('group') group?: string,
    @Query('funding') funding?: string,
    @Query('institution') institution?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('kind') kind?: string,
    @Query('open') open?: string,
    @Query('city') city?: string,
    @Query('near') near?: string,
    @Query('radius') radius?: string,
    @Query('area') area?: string,
    @Query('subject') subject?: string,
  ) {
    return this.catalog.list({
      q,
      type,
      format,
      maxCost,
      educationLevel,
      region,
      sort,
      group,
      funding,
      institution,
      page,
      limit,
      kind,
      open,
      city,
      near,
      radius,
      area,
      subject,
    });
  }

  @Get('geo')
  geo() {
    return { cities: listCities(), regions: listRegions(), subjects: SUBJECTS, defaultRadiusKm: 100 };
  }

  @Get('organizations')
  organizations() {
    return this.catalog.organizations();
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.catalog.get(id);
  }
}

@Controller('admin/opportunities')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminCatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list() {
    return this.catalog.adminList();
  }

  @Post()
  create(@Body(new ZodPipe(OpportunityInputSchema)) input: OpportunityInput) {
    return this.catalog.create(input);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body(new ZodPipe(OpportunityInputSchema)) input: OpportunityInput) {
    return this.catalog.update(id, input);
  }

  @Post(':id/publish')
  publish(@Param('id') id: string) {
    return this.catalog.publish(id);
  }

  @Post(':id/archive')
  archive(@Param('id') id: string) {
    return this.catalog.archive(id);
  }
}

@Controller('partner/opportunities')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('PARTNER')
export class PartnerCatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return user.organizationId ? this.catalog.partnerList(user.organizationId) : [];
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body(new ZodPipe(OpportunityInputSchema)) input: OpportunityInput) {
    if (!user.organizationId) {
      throw new BadRequestException('У партнёра нет организации');
    }
    return this.catalog.createForOrganization(user.organizationId, input);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodPipe(OpportunityInputSchema)) input: OpportunityInput,
  ) {
    if (!user.organizationId) {
      throw new BadRequestException('У партнёра нет организации');
    }
    return this.catalog.updateForOrganization(user.organizationId, id, input);
  }
}
