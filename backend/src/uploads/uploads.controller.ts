import {
  Controller,
  Post,
  Get,
  Param,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  NotFoundException,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync } from 'fs';
import { Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminGuard } from '../admin/admin.guard';

const UPLOAD_DIR = process.env.UPLOAD_DIR || join(process.cwd(), 'uploads');
if (!existsSync(UPLOAD_DIR)) {
  mkdirSync(UPLOAD_DIR, { recursive: true });
}

@ApiTags('Uploads')
@Controller('uploads')
export class UploadsController implements OnModuleInit, OnModuleDestroy {
  private cleanupTimer?: NodeJS.Timeout;

  onModuleInit() {
    this.cleanupEphemeralChatImages();
    this.cleanupTimer = setInterval(() => this.cleanupEphemeralChatImages(), 10 * 60 * 1000);
  }

  onModuleDestroy() {
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
  }

  private cleanupEphemeralChatImages() {
    try {
      const cutoff = Date.now() - 30 * 60 * 1000;
      for (const name of readdirSync(UPLOAD_DIR)) {
        if (!name.startsWith('chat_')) continue;
        const full = join(UPLOAD_DIR, name);
        const st = statSync(full);
        if (st.isFile() && st.mtimeMs < cutoff) {
          unlinkSync(full);
        }
      }
    } catch {}
  }

  @Post('chat-image')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: UPLOAD_DIR,
        filename: (_req, file, cb) => {
          const unique = `chat_${uuidv4()}${extname(file.originalname || '.png')}`;
          cb(null, unique);
        },
      }),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  uploadChatImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('لم يتم إرفاق صورة');
    return {
      imageId: file.filename,
      url: `/api/v1/uploads/${file.filename}`,
    };
  }

  @Post('image')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: UPLOAD_DIR,
        filename: (_req, file, cb) => {
          const unique = `${uuidv4()}${extname(file.originalname || '.png')}`;
          cb(null, unique);
        },
      }),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  uploadImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('لم يتم إرفاق صورة');
    return {
      imageId: file.filename,
      url: `/api/v1/uploads/${file.filename}`,
    };
  }

  @Post('lottie')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, AdminGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: UPLOAD_DIR,
        filename: (_req, _file, cb) => {
          cb(null, `lottie_${uuidv4()}.json`);
        },
      }),
      limits: { fileSize: 3 * 1024 * 1024 },
    }),
  )
  uploadLottie(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('لم يتم إرفاق ملف Lottie');
    const fullPath = join(UPLOAD_DIR, file.filename);
    try {
      const parsed = JSON.parse(readFileSync(fullPath, 'utf-8'));
      if (!parsed || typeof parsed !== 'object' || (!parsed.layers && !parsed.v)) {
        unlinkSync(fullPath);
        throw new BadRequestException('ملف JSON ليس بصيغة Lottie صالحة');
      }
    } catch (e: any) {
      if (existsSync(fullPath)) {
        try { unlinkSync(fullPath); } catch {}
      }
      if (e instanceof BadRequestException) throw e;
      throw new BadRequestException('ملف JSON غير صالح');
    }
    return {
      fileId: file.filename,
      url: `/api/v1/uploads/${file.filename}`,
    };
  }

  @Get(':filename')
  getFile(@Param('filename') filename: string, @Res() res: Response) {
    const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '');
    const filePath = join(UPLOAD_DIR, safeName);
    if (!existsSync(filePath)) {
      throw new NotFoundException('الملف غير موجود');
    }
    return res.sendFile(filePath);
  }
}
