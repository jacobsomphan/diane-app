import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { AutController } from './aut/aut.controller';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [AppController, AutController],
  providers: [AppService],
})
export class AppModule {}
