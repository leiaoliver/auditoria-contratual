import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'auth:isPublic';
/** Rota que dispensa token (health, login, documentação). */
export const Public = () => SetMetadata(IS_PUBLIC, true);
