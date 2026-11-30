import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  CreateTimberSourceDto,
  UpdateTimberSourceDto,
} from '../dto/master-data.dto';

@Injectable()
export class TimberSourceService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(company_id?: string) {
    let targetCompanyId = company_id;
    if (!targetCompanyId) {
      const firstCompany = await this.prisma.company.findFirst();
      if (firstCompany) targetCompanyId = firstCompany.id;
    }
    return this.prisma.timberSource.findMany({
      where: targetCompanyId ? { company_id: targetCompanyId } : {},
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, company_id: string) {
    const item = await this.prisma.timberSource.findUnique({
      where: { id, company_id },
    });
    if (!item) throw new NotFoundException('TimberSource not found');
    return item;
  }

  async create(data: CreateTimberSourceDto) {
    const cleanName = (data.name || '').trim();
    if (cleanName && data.company_id) {
      const existing = await this.prisma.timberSource.findFirst({
        where: {
          company_id: data.company_id,
          name: { equals: cleanName, mode: 'insensitive' },
        },
      });
      if (existing) {
        return existing;
      }
    }
    const code = (data.code || '').trim() || (cleanName ? cleanName.replace(/[^a-zA-Z0-9]/g, '').substring(0, 4).toUpperCase() + '-' + Math.floor(1000 + Math.random() * 9000) : 'SRC-' + Date.now());
    const type = (data.type || '').trim() || 'SUPPLIER';
    return this.prisma.timberSource.create({ data: { ...data, name: cleanName || data.name, code, type } as any });
  }

  async update(id: string, data: any, company_id: string) {
    await this.findOne(id, company_id);
    return this.prisma.timberSource.update({
      where: { id, company_id },
      data,
    });
  }

  async updateStatus(id: string, isActive: boolean, company_id: string) {
    await this.findOne(id, company_id);
    return this.prisma.timberSource.update({
      where: { id, company_id },
      data: { isActive },
    });
  }
}
