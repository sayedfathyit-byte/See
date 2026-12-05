import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    if (req.user?.globalRole !== 'SUPER_ADMIN') {
      throw new ForbiddenException('صلاحية مدير النظام مطلوبة');
    }
    return true;
  }
}
