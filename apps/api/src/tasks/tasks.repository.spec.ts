import { Test, TestingModule } from '@nestjs/testing';
import { TasksRepository } from './tasks.repository';
import DatabaseService from 'src/database/database.service';
import { OutlierService } from 'src/outlier/outlier.service';
import { DataSource } from 'src/types';

describe('TasksRepository', () => {
  let repository: TasksRepository;
  let databaseService: jest.Mocked<DatabaseService>;
  let outlierService: jest.Mocked<OutlierService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksRepository,
        {
          provide: DatabaseService,
          useValue: {
            runQuery: jest.fn().mockResolvedValue({ rows: [], rowCount: 0 }),
          },
        },
        {
          provide: OutlierService,
          useValue: {
            calculateBatchIsPm25Outlier: jest.fn().mockResolvedValue(new Map()),
          },
        },
      ],
    }).compile();

    repository = module.get<TasksRepository>(TasksRepository);
    databaseService = module.get(DatabaseService);
    outlierService = module.get(OutlierService);
  });

  describe('retrieveLocationIds', () => {
    it('should use parameterized query for dataSource', async () => {
      databaseService.runQuery.mockResolvedValue({
        rows: [{ json_object_agg: { '1': 10 } }],
        rowCount: 1,
      } as any);

      await repository.retrieveLocationIds(DataSource.AIRGRADIENT);

      const [query, params] = databaseService.runQuery.mock.calls[0];
      expect(query).toContain('$1');
      expect(query).not.toContain("'airgradient'");
      expect(params).toEqual([DataSource.AIRGRADIENT]);
    });
  });

  describe('_insertLatestMeasures (via insertLatestMeasures)', () => {
    const input = [
      {
        locationId: 1,
        locationReferenceId: 100,
        pm25: 12.5,
        pm10: 20,
        atmp: 25.3,
        rhum: 60,
        rco2: 400,
        measuredAt: '2024-01-01T00:00:00Z',
      },
    ];

    it('should use parameterized query when locationIdAvailable is true', async () => {
      await repository.insertLatestMeasures(DataSource.AIRGRADIENT, true, input);

      const [query, params] = databaseService.runQuery.mock.calls[0];
      expect(query).toContain('unnest');
      expect(query).toContain('$1');
      expect(query).not.toContain("'2024-01-01");
      expect(params).toBeDefined();
      expect(params[0]).toEqual([1]);
      expect(params[1]).toEqual([12.5]);
      expect(params[6]).toEqual(['2024-01-01T00:00:00Z']);
    });

    it('should use parameterized query when locationIdAvailable is false', async () => {
      await repository.insertLatestMeasures(DataSource.OPENAQ, false, input);

      const [query, params] = databaseService.runQuery.mock.calls[0];
      expect(query).toContain('unnest');
      expect(query).toContain('$9');
      expect(query).not.toContain("'openaq'");
      expect(params).toBeDefined();
      expect(params[0]).toEqual([100]);
      expect(params[8]).toEqual(DataSource.OPENAQ);
    });

    it('should never interpolate values directly into the query string', async () => {
      const maliciousInput = [
        {
          locationId: 1,
          locationReferenceId: 100,
          pm25: 12.5,
          pm10: 20,
          atmp: 25.3,
          rhum: 60,
          rco2: 400,
          measuredAt: "2024-01-01'); DROP TABLE measurement; --",
        },
      ];

      await repository.insertLatestMeasures(DataSource.AIRGRADIENT, true, maliciousInput);

      const [query] = databaseService.runQuery.mock.calls[0];
      expect(query).not.toContain('DROP TABLE');
      expect(query).not.toContain("2024-01-01');");
    });
  });
});
