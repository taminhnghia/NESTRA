import { useState } from 'react';
import { MapPin, Search, ShieldCheck } from 'lucide-react';
import { isValidCoordinatePair } from '../../config/mapConfig';
import { createManualPinResult, nominatimGeocodingAdapter } from '../../services/geocodingAdapter';

interface PropertyLocationPickerProps {
  latitude: number | null;
  longitude: number | null;
  privacyApproximate?: boolean;
  onChange: (coords: { latitude: number; longitude: number; label?: string }) => void;
}

/**
 * Reusable property coordinate picker supporting manual pin coordinates and optional
 * rate-limited Nominatim lookup (strictly no autocomplete, zero paid API keys).
 */
export function PropertyLocationPicker({
  latitude,
  longitude,
  privacyApproximate = true,
  onChange,
}: PropertyLocationPickerProps) {
  const [query, setQuery] = useState('');
  const [latInput, setLatInput] = useState(latitude !== null ? String(latitude) : '');
  const [lngInput, setLngInput] = useState(longitude !== null ? String(longitude) : '');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const handleGeocodeSearch = async () => {
    setStatus(null);
    if (query.trim().length < 4) {
      setStatus('Vui lòng nhập tối thiểu 4 ký tự địa chỉ để tra cứu.');
      return;
    }
    setLoading(true);
    const result = await nominatimGeocodingAdapter.geocode(query);
    setLoading(false);
    if (!result) {
      setStatus('Không tìm thấy kết quả hoặc bị giới hạn tần suất. Bạn có thể nhập tọa độ thủ công.');
      return;
    }
    setLatInput(String(result.latitude));
    setLngInput(String(result.longitude));
    onChange({ latitude: result.latitude, longitude: result.longitude, label: result.displayLabel });
    setStatus(`Đã lấy tọa độ (${result.source === 'NOMINATIM_CACHE' ? 'cache' : 'Nominatim'}).`);
  };

  const handleManualApply = () => {
    const lat = Number(latInput);
    const lng = Number(lngInput);
    if (!isValidCoordinatePair(lat, lng)) {
      setStatus('Tọa độ không hợp lệ. Vui lòng kiểm tra vĩ độ (-90..90) và kinh độ (-180..180).');
      return;
    }
    const pin = createManualPinResult(lat, lng);
    onChange({ latitude: pin.latitude, longitude: pin.longitude, label: pin.displayLabel });
    setStatus('Đã cập nhật tọa độ thủ công.');
  };

  const approxLat = isValidCoordinatePair(latitude, longitude) ? latitude!.toFixed(3) : null;
  const approxLng = isValidCoordinatePair(latitude, longitude) ? longitude!.toFixed(3) : null;

  return (
    <div className="rounded-2xl border border-[#D8E1DC] bg-[#F7F6F2] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#123D35]">
          <MapPin className="w-4 h-4 text-[#20A47B]" />
          <span>Vị trí & tọa độ bất động sản</span>
        </div>
        {privacyApproximate && approxLat && approxLng && (
          <span className="inline-flex items-center gap-1 text-[11px] text-[#202C33]/75 tabular-nums">
            <ShieldCheck className="w-3.5 h-3.5 text-[#20A47B]" />
            Công khai gần đúng: ~{approxLat}, {approxLng}
          </span>
        )}
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nhập địa chỉ để tra cứu (không tự động autocomplete)"
          className="flex-1 h-10 px-3 rounded-xl border border-[#D8E1DC] bg-white text-sm text-[#202C33] focus:outline-none focus:border-[#20A47B]"
        />
        <button
          type="button"
          onClick={handleGeocodeSearch}
          disabled={loading}
          className="h-10 px-4 rounded-xl bg-[#123D35] hover:bg-[#194F45] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          <Search className="w-3.5 h-3.5" />
          {loading ? 'Đang tìm...' : 'Tra cứu'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <input
          type="number"
          step="0.00001"
          value={latInput}
          onChange={(e) => setLatInput(e.target.value)}
          placeholder="Vĩ độ (vd: 10.7769)"
          className="h-10 px-3 rounded-xl border border-[#D8E1DC] bg-white text-xs tabular-nums focus:outline-none focus:border-[#20A47B]"
        />
        <input
          type="number"
          step="0.00001"
          value={lngInput}
          onChange={(e) => setLngInput(e.target.value)}
          placeholder="Kinh độ (vd: 106.6951)"
          className="h-10 px-3 rounded-xl border border-[#D8E1DC] bg-white text-xs tabular-nums focus:outline-none focus:border-[#20A47B]"
        />
        <button
          type="button"
          onClick={handleManualApply}
          className="h-10 px-3 rounded-xl border border-[#123D35]/20 bg-white hover:bg-[#E4EEE9] text-[#123D35] text-xs font-semibold cursor-pointer"
        >
          Xác nhận tọa độ
        </button>
      </div>

      {status && <p className="text-xs text-[#202C33]/80">{status}</p>}
    </div>
  );
}
