import { AuditController } from './audit.controller';
import { AuditService } from './audit.service';

describe('AuditController', () => {
  it('delegates audit log listing to the service', async () => {
    const audit = { findAll: jest.fn().mockResolvedValue({ data: [] }) };
    const controller = new AuditController(audit as unknown as AuditService);
    const query = { action: 'users.create', limit: 10 };

    await expect(controller.findAll(query as never)).resolves.toEqual({
      data: [],
    });
    expect(audit.findAll).toHaveBeenCalledWith(query);
  });
});
