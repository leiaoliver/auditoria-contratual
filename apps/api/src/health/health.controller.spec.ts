import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  it('informa que a API está no ar', () => {
    expect(new HealthController().check()).toEqual({ status: 'ok' });
  });
});
