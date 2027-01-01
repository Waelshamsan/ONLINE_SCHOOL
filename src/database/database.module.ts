import { Global, Module } from '@nestjs/common';
import { DatabaseHealthCheck } from './database-health-check.service';
import { RLSService } from './rls.service';
import { TransactionService } from './transaction.service';

@Global()
@Module({
  providers: [RLSService, TransactionService, DatabaseHealthCheck],
  exports: [RLSService, TransactionService, DatabaseHealthCheck],
})
export class DatabaseModule {}
