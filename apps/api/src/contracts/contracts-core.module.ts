import { Module } from '@nestjs/common';
import { ContractTermsLoader } from './contract-terms.loader.js';

@Module({
  providers: [ContractTermsLoader],
  exports: [ContractTermsLoader],
})
export class ContractsCoreModule {}
