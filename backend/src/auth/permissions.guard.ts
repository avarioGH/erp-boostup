import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from './permissions.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { MemoryCacheService } from '../common/memory-cache.service';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
    private cache: MemoryCacheService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    const userId = user.userId || user.id || user.sub;

    // Load user role with 60s cache
    const dbUser = await this.cache.getOrSet(`user_perm_${userId}`, 60, async () => {
      return this.prisma.user.findUnique({
        where: { id: userId },
        include: {
          role: {
            include: {
              permissions: {
                include: { permission: true },
              },
            },
          },
        },
      });
    });

    if (!dbUser || !dbUser.role) {
      // If user exists without explicit role relation, fallback to allowing if role string exists in payload
      if (user.role && typeof user.role === 'string') {
        const payloadRole = user.role.toUpperCase();
        if (payloadRole.includes('OWNER') || payloadRole.includes('ADMIN') || payloadRole.includes('SUPERADMIN')) {
          return true;
        }
      }
      throw new ForbiddenException('User has no role');
    }

    const userPermissions = dbUser.role.permissions.map(
      (p) => p.permission.name,
    );

    const roleNameUpper = (dbUser.role.name || '').toUpperCase();
    if (
      roleNameUpper === 'OWNER' ||
      roleNameUpper === 'ADMIN' ||
      roleNameUpper === 'KASIR' ||
      roleNameUpper === 'CASHIER' ||
      roleNameUpper === 'SUPERADMIN' ||
      roleNameUpper === 'FULL_ADMIN' ||
      roleNameUpper.includes('ADMIN') ||
      roleNameUpper.includes('OWNER')
    ) {
      return true;
    }

    const hasPermission = requiredPermissions.every(
      (permission) =>
        userPermissions.includes(permission) || userPermissions.includes('*'),
    );

    if (!hasPermission) {
      throw new ForbiddenException(
        `Insufficient permissions. Required: ${requiredPermissions.join(',')}`,
      );
    }

    return true;
  }
}
