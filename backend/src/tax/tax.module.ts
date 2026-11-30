import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { TaxService } from './tax.service';
import { TaxEngineService } from './tax-engine.service';
import { TaxController } from './tax.controller';
import { CredentialEncryptionService } from './credential-encryption.service';
import { MaskingSanitizationService } from './masking-sanitization.service';
import { PreFlightApprovalService } from './pre-flight-approval.service';

@Module({
  imports: [PrismaModule],
  controllers: [TaxController],
  providers: [
    TaxService,
    TaxEngineService,
    CredentialEncryptionService,
    MaskingSanitizationService,
    PreFlightApprovalService,
  ],
  exports: [
    TaxService,
    TaxEngineService,
    CredentialEncryptionService,
    MaskingSanitizationService,
    PreFlightApprovalService,
  ],
})
export class TaxModule {}

