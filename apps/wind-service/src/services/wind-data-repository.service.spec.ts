jest.mock('../config/database.config', () => ({ pool: {} }));
jest.mock('../utils/logger', () => ({
  logger: { info: jest.fn(), error: jest.fn(), warn: jest.fn() },
}));

import { WindDataRepositoryService } from './wind-data-repository.service';

const makeGfsData = (
  uValues: (number | null | undefined)[],
  vValues: (number | null | undefined)[],
) => {
  const nx = uValues.length;
  return [
    {
      header: { refTime: '2024-01-01T00:00:00Z', nx, ny: 1, la1: 0, lo1: 0, dx: 1, dy: 1 },
      data: uValues,
    },
    {
      header: { refTime: '2024-01-01T00:00:00Z', nx, ny: 1, la1: 0, lo1: 0, dx: 1, dy: 1 },
      data: vValues,
    },
  ];
};

describe('WindDataRepositoryService.transformWindData', () => {
  const service = new WindDataRepositoryService();

  it('should filter out null values', () => {
    const data = makeGfsData([1, null, 3], [4, 5, null]);
    const records = service.transformWindData(data);

    expect(records).toHaveLength(1);
    expect(records[0].u_component).toBe(1);
  });

  it('should filter out undefined values', () => {
    const data = makeGfsData([1, undefined], [3, 4]);
    const records = service.transformWindData(data);

    expect(records).toHaveLength(1);
    expect(records[0].u_component).toBe(1);
  });

  it('should filter out NaN values', () => {
    const data = makeGfsData([1, NaN], [3, NaN]);
    const records = service.transformWindData(data);

    expect(records).toHaveLength(1);
    expect(records[0].u_component).toBe(1);
  });

  it('should filter out Infinity values', () => {
    const data = makeGfsData([Infinity, 2], [-Infinity, 4]);
    const records = service.transformWindData(data);

    expect(records).toHaveLength(1);
    expect(records[0].u_component).toBe(2);
  });

  it('should keep valid numeric values including zero', () => {
    const data = makeGfsData([0, -5.2], [0, 3.1]);
    const records = service.transformWindData(data);

    expect(records).toHaveLength(2);
    expect(records[0].u_component).toBe(0);
    expect(records[1].u_component).toBe(-5.2);
  });
});
