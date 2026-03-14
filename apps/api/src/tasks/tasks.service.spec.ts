import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { TasksService } from './tasks.service';
import { TasksRepository } from './tasks.repository';
import { NotificationsService } from 'src/notifications/notifications.service';

describe('TasksService', () => {
  let service: TasksService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        {
          provide: TasksRepository,
          useValue: {
            insertLatestMeasures: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn(),
          },
        },
        {
          provide: NotificationsService,
          useValue: {},
        },
      ],
    }).compile();

    service = module.get<TasksService>(TasksService);
  });

  it('should reset guard flag when getLatest throws', async () => {
    jest.spyOn(service as any, 'getLatest').mockRejectedValue(new Error('plugin import failed'));

    await expect(service.getAirgradientLatest()).rejects.toThrow('plugin import failed');

    expect((service as any).isAirgradientLatestJobRunning).toBe(false);
  });

  it('should reset guard flag when getLatest succeeds', async () => {
    jest.spyOn(service as any, 'getLatest').mockResolvedValue(undefined);

    await service.getAirgradientLatest();

    expect((service as any).isAirgradientLatestJobRunning).toBe(false);
  });

  it('should skip execution when job is already running', async () => {
    (service as any).isAirgradientLatestJobRunning = true;
    const getLatestSpy = jest.spyOn(service as any, 'getLatest').mockResolvedValue(undefined);

    await service.getAirgradientLatest();

    expect(getLatestSpy).not.toHaveBeenCalled();
  });
});
