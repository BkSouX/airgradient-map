import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { OutlierService } from './outlier.service';
import { OutlierRepository } from './outlier.repository';
import { NearbyPm25Stats } from './nearby-pm25-stats.entity';

describe('OutlierService', () => {
  let service: OutlierService;
  let outlierRepository: jest.Mocked<OutlierRepository>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OutlierService,
        {
          provide: OutlierRepository,
          useValue: {
            getBatchSameValue24hCheck: jest.fn(),
            getBatchSpatialZScoreStats: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue: number) => defaultValue),
          },
        },
      ],
    }).compile();

    service = module.get<OutlierService>(OutlierService);
    outlierRepository = module.get(OutlierRepository);
  });

  it('should not mark as outlier when stddev is zero and pm25 differs from mean', async () => {
    const dataPoints = [
      { locationReferenceId: 1, pm25: 51, measuredAt: '2024-01-01T00:00:00Z' },
    ];

    outlierRepository.getBatchSameValue24hCheck.mockResolvedValue(new Map());
    outlierRepository.getBatchSpatialZScoreStats.mockResolvedValue(
      new Map([['1_2024-01-01T00:00:00Z', new NearbyPm25Stats(50, 0)]]),
    );

    const results = await service.calculateBatchIsPm25Outlier('airgradient', dataPoints);

    expect(results.get('1_2024-01-01T00:00:00Z')).toBe(false);
  });

  it('should detect outlier when z-score exceeds threshold (mean >= 50)', async () => {
    const dataPoints = [
      { locationReferenceId: 1, pm25: 200, measuredAt: '2024-01-01T00:00:00Z' },
    ];

    outlierRepository.getBatchSameValue24hCheck.mockResolvedValue(new Map());
    outlierRepository.getBatchSpatialZScoreStats.mockResolvedValue(
      new Map([['1_2024-01-01T00:00:00Z', new NearbyPm25Stats(60, 10)]]),
    );

    const results = await service.calculateBatchIsPm25Outlier('airgradient', dataPoints);

    expect(results.get('1_2024-01-01T00:00:00Z')).toBe(true);
  });

  it('should not mark as outlier when z-score is within threshold', async () => {
    const dataPoints = [
      { locationReferenceId: 1, pm25: 62, measuredAt: '2024-01-01T00:00:00Z' },
    ];

    outlierRepository.getBatchSameValue24hCheck.mockResolvedValue(new Map());
    outlierRepository.getBatchSpatialZScoreStats.mockResolvedValue(
      new Map([['1_2024-01-01T00:00:00Z', new NearbyPm25Stats(60, 10)]]),
    );

    const results = await service.calculateBatchIsPm25Outlier('airgradient', dataPoints);

    expect(results.get('1_2024-01-01T00:00:00Z')).toBe(false);
  });

  it('should use absolute threshold when mean < 50', async () => {
    const dataPoints = [
      { locationReferenceId: 1, pm25: 10, measuredAt: '2024-01-01T00:00:00Z' },
      { locationReferenceId: 2, pm25: 80, measuredAt: '2024-01-01T00:00:00Z' },
    ];

    outlierRepository.getBatchSameValue24hCheck.mockResolvedValue(new Map());
    outlierRepository.getBatchSpatialZScoreStats.mockResolvedValue(
      new Map([
        ['1_2024-01-01T00:00:00Z', new NearbyPm25Stats(12, 5)],
        ['2_2024-01-01T00:00:00Z', new NearbyPm25Stats(10, 5)],
      ]),
    );

    const results = await service.calculateBatchIsPm25Outlier('airgradient', dataPoints);

    expect(results.get('1_2024-01-01T00:00:00Z')).toBe(false);
    expect(results.get('2_2024-01-01T00:00:00Z')).toBe(true);
  });

  it('should not mark as outlier when no spatial stats available', async () => {
    const dataPoints = [
      { locationReferenceId: 1, pm25: 25, measuredAt: '2024-01-01T00:00:00Z' },
    ];

    outlierRepository.getBatchSameValue24hCheck.mockResolvedValue(new Map());
    outlierRepository.getBatchSpatialZScoreStats.mockResolvedValue(new Map());

    const results = await service.calculateBatchIsPm25Outlier('airgradient', dataPoints);

    expect(results.get('1_2024-01-01T00:00:00Z')).toBe(false);
  });

  it('should mark as outlier when same value for 24 hours', async () => {
    const dataPoints = [
      { locationReferenceId: 1, pm25: 25, measuredAt: '2024-01-01T00:00:00Z' },
    ];

    outlierRepository.getBatchSameValue24hCheck.mockResolvedValue(
      new Map([['1_2024-01-01T00:00:00Z', true]]),
    );
    outlierRepository.getBatchSpatialZScoreStats.mockResolvedValue(new Map());

    const results = await service.calculateBatchIsPm25Outlier('airgradient', dataPoints);

    expect(results.get('1_2024-01-01T00:00:00Z')).toBe(true);
  });
});
