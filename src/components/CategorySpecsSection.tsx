import type { Bed, MarketplaceListingView, PropertyBuilding, Room } from '../types/domain';
import { useLanguage } from '../contexts/LanguageContext';
import { formatCurrencyLocalized } from '../i18n/content';

interface CategorySpecsSectionProps {
  listing: MarketplaceListingView;
  room: Room;
  building?: PropertyBuilding;
  beds: Bed[];
  sameBuildingRoomCount: number;
}

interface SpecRow {
  labelVi: string;
  labelEn: string;
  valueVi: string;
  valueEn: string;
}

/**
 * Renders category-specific property details strictly from real declared fields (never fabricates undeclared values).
 * Covers: Boarding Room, Apartment, Serviced Apartment, Whole House, Dorm/Co-living, Corporate multi-room.
 */
export function CategorySpecsSection({
  listing,
  room,
  building,
  beds,
  sameBuildingRoomCount,
}: CategorySpecsSectionProps) {
  const { lang, tr } = useLanguage();
  const hasAmenity = (key: string) =>
    room.amenities.some((a) => String(a).toLowerCase().includes(key.toLowerCase()));

  const declared = (val: string | number | undefined | null, suffixVi = '', suffixEn = '') =>
    val !== undefined && val !== null && val !== ''
      ? { vi: `${val}${suffixVi}`, en: `${val}${suffixEn || suffixVi}` }
      : { vi: 'Chưa khai báo', en: 'Not declared' };

  const yesNo = (flag: boolean | undefined) =>
    flag === undefined
      ? { vi: 'Chưa khai báo', en: 'Not declared' }
      : flag
      ? { vi: 'Có', en: 'Yes' }
      : { vi: 'Không', en: 'No' };

  const pType = listing.propertyType;
  let headingVi = 'Thông số chi tiết theo loại hình';
  let headingEn = 'Category-specific specifications';
  const rows: SpecRow[] = [];

  if (
    room.leaseMode === 'PER_BED' ||
    listing.category === 'o-ghep' ||
    pType === 'co-living' ||
    pType === 'ky-tuc-xa' ||
    pType === 'giuong-tang' ||
    pType === 'phong-o-ghep' ||
    pType === 'nha-o-sinh-vien'
  ) {
    headingVi = 'Thông tin Ký túc xá / Ở ghép / Co-living';
    headingEn = 'Dormitory / Co-living / Shared Room Details';
    const availBeds = beds.filter((b) => b.status === 'AVAILABLE').length;
    rows.push(
      { labelVi: 'Hình thức thuê', labelEn: 'Lease mode', valueVi: 'Theo giường / Ở ghép', valueEn: 'Per bed / Shared' },
      {
        labelVi: 'Tổng giường / Còn trống',
        labelEn: 'Total / Available beds',
        valueVi: beds.length ? `${beds.length} giường (${availBeds} trống)` : 'Chưa khai báo',
        valueEn: beds.length ? `${beds.length} beds (${availBeds} open)` : 'Not declared',
      },
      {
        labelVi: 'WC riêng',
        labelEn: 'Private bathroom',
        valueVi: yesNo(room.privateBathroom).vi,
        valueEn: yesNo(room.privateBathroom).en,
      },
      {
        labelVi: 'Chi phí mỗi người (ước tính)',
        labelEn: 'Est. base rent/person',
        valueVi: formatCurrencyLocalized(
          Math.round(room.baseRent / Math.max(1, room.leaseMode === 'PER_BED' ? 1 : room.maxOccupants)),
          'vi'
        ),
        valueEn: formatCurrencyLocalized(
          Math.round(room.baseRent / Math.max(1, room.leaseMode === 'PER_BED' ? 1 : room.maxOccupants)),
          'en'
        ),
      },
      { labelVi: 'Sức chứa tối đa', labelEn: 'Max occupants', valueVi: `${room.maxOccupants} người`, valueEn: `${room.maxOccupants} people` },
      { labelVi: 'Nấu ăn', labelEn: 'Cooking allowed', valueVi: yesNo(room.cookingAllowed).vi, valueEn: yesNo(room.cookingAllowed).en }
    );
  } else if (
    listing.category === 'nha-nguyen-can' ||
    pType === 'nha-nguyen-can' ||
    pType === 'nha-pho' ||
    pType === 'nha-trong-hem' ||
    pType === 'biet-thu'
  ) {
    headingVi = 'Thông tin Nhà nguyên căn';
    headingEn = 'Whole House Specifications';
    rows.push(
      { labelVi: 'Diện tích sử dụng', labelEn: 'Usable area', valueVi: `${room.area} m²`, valueEn: `${room.area} m²` },
      { labelVi: 'Số tầng tòa nhà', labelEn: 'Building floors', valueVi: declared(building?.floors, ' tầng').vi, valueEn: declared(building?.floors, ' floors').en },
      { labelVi: 'Phòng ngủ / WC', labelEn: 'Bedrooms / Bathrooms', valueVi: `${declared(room.bedrooms).vi} / ${declared(room.bathrooms).vi}`, valueEn: `${declared(room.bedrooms).en} / ${declared(room.bathrooms).en}` },
      { labelVi: 'Ban công / Sân', labelEn: 'Balcony / Yard', valueVi: yesNo(room.hasBalcony ?? hasAmenity('ban-cong')).vi, valueEn: yesNo(room.hasBalcony ?? hasAmenity('ban-cong')).en },
      { labelVi: 'Chỗ đậu xe', labelEn: 'Parking space', valueVi: yesNo(room.parkingMode !== 'UNKNOWN' || hasAmenity('de-xe')).vi, valueEn: yesNo(room.parkingMode !== 'UNKNOWN' || hasAmenity('de-xe')).en },
      { labelVi: 'Sức chứa tối đa', labelEn: 'Max occupants', valueVi: `${room.maxOccupants} người`, valueEn: `${room.maxOccupants} people` }
    );
  } else if (pType === 'can-ho-dich-vu') {
    headingVi = 'Thông tin Căn hộ dịch vụ';
    headingEn = 'Serviced Apartment Details';
    rows.push(
      { labelVi: 'Diện tích', labelEn: 'Area', valueVi: `${room.area} m²`, valueEn: `${room.area} m²` },
      {
        labelVi: 'Internet / Wi-Fi',
        labelEn: 'Internet / Wi-Fi',
        valueVi: room.internetMode === 'INCLUDED' ? 'Đã bao gồm' : room.internetMode === 'UNKNOWN' ? 'Chưa khai báo' : formatCurrencyLocalized(room.internetFee, 'vi'),
        valueEn: room.internetMode === 'INCLUDED' ? 'Included' : room.internetMode === 'UNKNOWN' ? 'Not declared' : formatCurrencyLocalized(room.internetFee, 'en'),
      },
      {
        labelVi: 'Máy giặt / Giặt ủi',
        labelEn: 'Laundry',
        valueVi: hasAmenity('may-giat') ? 'Có hỗ trợ' : 'Chưa khai báo',
        valueEn: hasAmenity('may-giat') ? 'Available' : 'Not declared',
      },
      { labelVi: 'Phòng ngủ / WC', labelEn: 'Bedrooms / Bathrooms', valueVi: `${declared(room.bedrooms).vi} / ${declared(room.bathrooms).vi}`, valueEn: `${declared(room.bedrooms).en} / ${declared(room.bathrooms).en}` },
      { labelVi: 'Thời hạn thuê tối thiểu', labelEn: 'Min lease term', valueVi: declared(room.minimumRentalTermMonths, ' tháng').vi, valueEn: declared(room.minimumRentalTermMonths, ' months').en },
      {
        labelVi: 'Phí quản lý / dịch vụ',
        labelEn: 'Management fee',
        valueVi: room.managementFee > 0 ? formatCurrencyLocalized(room.managementFee, 'vi') : 'Chưa khai báo',
        valueEn: room.managementFee > 0 ? formatCurrencyLocalized(room.managementFee, 'en') : 'Not declared',
      }
    );
  } else if (
    listing.category === 'can-ho' ||
    pType === 'can-ho-chung-cu' ||
    pType === 'can-ho-mini' ||
    pType === 'studio' ||
    pType === 'duplex' ||
    pType === 'penthouse'
  ) {
    headingVi = 'Thông tin Căn hộ chung cư / Studio';
    headingEn = 'Apartment / Studio Details';
    rows.push(
      { labelVi: 'Dự án / Tòa nhà', labelEn: 'Building / Project', valueVi: declared(building?.name).vi, valueEn: declared(building?.name).en },
      { labelVi: 'Tầng', labelEn: 'Floor', valueVi: declared(room.floor).vi, valueEn: declared(room.floor).en },
      { labelVi: 'Phòng ngủ / WC', labelEn: 'Bedrooms / Bathrooms', valueVi: `${declared(room.bedrooms).vi} / ${declared(room.bathrooms).vi}`, valueEn: `${declared(room.bedrooms).en} / ${declared(room.bathrooms).en}` },
      { labelVi: 'Ban công', labelEn: 'Balcony', valueVi: yesNo(room.hasBalcony ?? hasAmenity('ban-cong')).vi, valueEn: yesNo(room.hasBalcony ?? hasAmenity('ban-cong')).en },
      {
        labelVi: 'Phí quản lý',
        labelEn: 'Management fee',
        valueVi: room.managementFee > 0 ? formatCurrencyLocalized(room.managementFee, 'vi') : 'Chưa khai báo',
        valueEn: room.managementFee > 0 ? formatCurrencyLocalized(room.managementFee, 'en') : 'Not declared',
      },
      {
        labelVi: 'Phí gửi xe',
        labelEn: 'Parking fee',
        valueVi: room.parkingMode === 'INCLUDED' ? 'Miễn phí' : room.parkingMode === 'UNKNOWN' ? 'Chưa khai báo' : `${formatCurrencyLocalized(room.parkingFee, 'vi')}/xe`,
        valueEn: room.parkingMode === 'INCLUDED' ? 'Included' : room.parkingMode === 'UNKNOWN' ? 'Not declared' : `${formatCurrencyLocalized(room.parkingFee, 'en')}/vehicle`,
      }
    );
  } else {
    headingVi = 'Thông tin Phòng trọ';
    headingEn = 'Boarding Room Specifications';
    rows.push(
      { labelVi: 'WC riêng', labelEn: 'Private bathroom', valueVi: yesNo(room.privateBathroom).vi, valueEn: yesNo(room.privateBathroom).en },
      { labelVi: 'Nấu ăn / Bếp', labelEn: 'Cooking / Kitchen', valueVi: yesNo(room.cookingAllowed ?? hasAmenity('bep')).vi, valueEn: yesNo(room.cookingAllowed ?? hasAmenity('bep')).en },
      { labelVi: 'Cửa sổ / Thoáng khí', labelEn: 'Window / Ventilation', valueVi: yesNo(room.hasWindow).vi, valueEn: yesNo(room.hasWindow).en },
      { labelVi: 'Máy lạnh', labelEn: 'Air conditioner', valueVi: yesNo(hasAmenity('dieu-hoa')).vi, valueEn: yesNo(hasAmenity('dieu-hoa')).en },
      { labelVi: 'Nuôi thú cưng', labelEn: 'Pet friendly', valueVi: yesNo(room.petAllowed).vi, valueEn: yesNo(room.petAllowed).en },
      {
        labelVi: 'Gửi xe',
        labelEn: 'Parking',
        valueVi: room.parkingMode === 'INCLUDED' ? 'Miễn phí' : room.parkingMode === 'UNKNOWN' ? 'Chưa khai báo' : `${formatCurrencyLocalized(room.parkingFee, 'vi')}/xe`,
        valueEn: room.parkingMode === 'INCLUDED' ? 'Included' : room.parkingMode === 'UNKNOWN' ? 'Not declared' : `${formatCurrencyLocalized(room.parkingFee, 'en')}/vehicle`,
      }
    );
  }

  if (sameBuildingRoomCount >= 2) {
    rows.push({
      labelVi: 'Thuê nhóm / doanh nghiệp',
      labelEn: 'Group / Corporate',
      valueVi: `${sameBuildingRoomCount} phòng cùng tòa nhà — hỗ trợ báo giá nhóm`,
      valueEn: `${sameBuildingRoomCount} units in building — supports group quote`,
    });
  }

  return (
    <div className="pt-4 border-t border-[#E2E8F0] space-y-2.5">
      <h3 className="text-xs font-bold uppercase tracking-wide text-[#007F64]">
        {lang === 'en' ? headingEn : headingVi}
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
        {rows.map((r) => (
          <div key={r.labelEn} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
            <div className="text-[11px] text-[#64748B]">{tr(r.labelVi, r.labelEn)}</div>
            <div className="font-semibold text-[#102A43] mt-0.5">{tr(r.valueVi, r.valueEn)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
