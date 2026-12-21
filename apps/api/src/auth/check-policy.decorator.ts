import { SetMetadata } from '@nestjs/common';
import type { Action, Subject } from './ability.factory.js';

export const POLICY = 'auth:policy';
/** Exige que o papel do usuário permita a ação sobre o tipo de recurso (403 se não permitir). */
export const CheckPolicy = (action: Action, subject: Subject) => SetMetadata(POLICY, { action, subject });
