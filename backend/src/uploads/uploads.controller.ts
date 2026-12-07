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
import { diskStorage, memoryStorage } from 'multer';
import { extname, join } from 'path';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync } from 'fs';
import { Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminGuard } from '../admin/admin.guard';
import { PrismaService } from '../prisma/prisma.service';

const UPLOAD_DIR = process.env.UPLOAD_DIR || join(process.cwd(), 'uploads');
if (!existsSync(UPLOAD_DIR)) {
  mkdirSync(UPLOAD_DIR, { recursive: true });
}

@ApiTags('Uploads')
@Controller('uploads')
export class UploadsController implements OnModuleInit, OnModuleDestroy {
  private cleanupTimer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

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

  private validateAndNormalizeImage(file: Express.Multer.File) {
    if (!file) throw new BadRequestException('لم يتم إرفاق صورة');
    const bytes = readFileSync(file.path).subarray(0, 12);
    let extension: string | null = null;
    if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) extension = '.png';
    else if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) extension = '.jpg';
    else if (bytes.length >= 6 && ['GIF87a', 'GIF89a'].includes(bytes.subarray(0, 6).toString('ascii'))) extension = '.gif';
    else if (bytes.length >= 12 && bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP') extension = '.webp';
    if (!extension) {
      unlinkSync(file.path);
      throw new BadRequestException('صيغة الصورة غير مدعومة');
    }

    const prefix = file.filename.startsWith('chat_') ? 'chat_' : '';
    const filename = `${prefix}${uuidv4()}${extension}`;
    const destination = join(UPLOAD_DIR, filename);
    renameSync(file.path, destination);
    return filename;
  }

  private getImageContentType(file: Express.Multer.File) {
    if (!file?.buffer?.length) throw new BadRequestException('لم يتم إرفاق صورة');
    const bytes = file.buffer.subarray(0, 12);
    if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
    if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
    if (bytes.length >= 6 && ['GIF87a', 'GIF89a'].includes(bytes.subarray(0, 6).toString('ascii'))) return 'image/gif';
    if (bytes.length >= 12 && bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
    throw new BadRequestException('صيغة الصورة غير مدعومة');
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
    const filename = this.validateAndNormalizeImage(file);
    return {
      imageId: filename,
      url: `/api/v1/uploads/${filename}`,
    };
  }

  @Post('image')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  async uploadImage(@UploadedFile() file: Express.Multer.File) {
    const contentType = this.getImageContentType(file);
    const stored = await this.prisma.storedUpload.create({
      data: { contentType, data: file.buffer },
      select: { id: true },
    });
    return {
      imageId: stored.id,
      url: `/api/v1/uploads/${stored.id}`,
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
  async getFile(@Param('filename') filename: string, @Res() res: Response) {
    const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '');
    const stored = await this.prisma.storedUpload.findUnique({
      where: { id: safeName },
      select: { contentType: true, data: true },
    });
    if (stored) {
      res.setHeader('Content-Type', stored.contentType);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      return res.send(Buffer.from(stored.data));
    }

    const filePath = join(UPLOAD_DIR, safeName);
    if (!existsSync(filePath)) {
      throw new NotFoundException('الملف غير موجود');
    }
    return res.sendFile(filePath);
  }
}
