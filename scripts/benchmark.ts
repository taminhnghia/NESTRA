/**
 * Standalone scalability benchmark script — NOT imported by the Vite app bundle.
 * Run via: npx tsx scripts/benchmark.ts
 */
interface SyntheticListing {
  id: string;
  city: string;
  district: string;
  price: number;
  area: number;
  verified: boolean;
  available: boolean;
  amenities: string[];
}

const CITIES = ['TP. Hồ Chí Minh', 'Hà Nội', 'Đà Nẵng', 'Cần Thơ', 'Hải Phòng'];
const DISTRICTS = ['Bình Thạnh', 'Thủ Đức', 'Cầu Giấy', 'Hải Châu', 'Ninh Kiều', 'Quận 7', 'Gò Vấp'];
const AMENITY_POOL = ['dieu-hoa', 'may-giat', 'ban-cong', 'thang-may', 'wifi', 'gio-tu-do', 'pet'];

function generateListings(count: number): SyntheticListing[] {
  const list: SyntheticListing[] = new Array(count);
  for (let i = 0; i < count; i++) {
    list[i] = {
      id: `syn-${i}`,
      city: CITIES[i % CITIES.length],
      district: DISTRICTS[i % DISTRICTS.length],
      price: 2000000 + ((i * 350000) % 9000000),
      area: 18 + (i % 45),
      verified: i % 3 === 0,
      available: i % 4 !== 0,
      amenities: [
        AMENITY_POOL[i % AMENITY_POOL.length],
        AMENITY_POOL[(i + 2) % AMENITY_POOL.length],
        AMENITY_POOL[(i + 4) % AMENITY_POOL.length],
      ],
    };
  }
  return list;
}

function runBench(count: number) {
  const tGen0 = performance.now();
  const data = generateListings(count);
  const tGen1 = performance.now();

  const tFilter0 = performance.now();
  const filtered = data
    .filter(
      (item) =>
        item.available &&
        item.verified &&
        item.city === 'TP. Hồ Chí Minh' &&
        item.price <= 6500000 &&
        item.area >= 22 &&
        item.amenities.includes('dieu-hoa')
    )
    .sort((a, b) => a.price - b.price);
  const tFilter1 = performance.now();

  console.log(
    JSON.stringify({
      datasetSize: count,
      generateMs: Number((tGen1 - tGen0).toFixed(2)),
      filterAndSortMs: Number((tFilter1 - tFilter0).toFixed(2)),
      matchedCount: filtered.length,
    })
  );
}

console.log('NESTRA V2.9 Beta Standalone Search/Filter Benchmark (Node.js local)');
runBench(500);
runBench(2000);
runBench(10000);
