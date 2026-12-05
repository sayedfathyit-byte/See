import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Controller('zones')
export class ZonesController {
  constructor(private prisma: PrismaService) {}

  @Get()
  findAll() {
    return this.prisma.zone.findMany({
      where: { isActive: true },
      orderBy: { displayOrder: 'asc' },
    });
  }
}
