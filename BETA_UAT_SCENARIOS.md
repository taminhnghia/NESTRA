# NESTRA V2.9.0-beta — Beta UAT Scenarios

Full live list is also embedded in **Admin → Beta QA Center** (`src/services/supportFeedbackService.ts`).

| ID | Scenario | Route | Status | Mode |
|---|---|---|---|---|
| UAT-01 | Search & basic room filters | `/tim-kiem` | PASSED | AUTOMATED |
| UAT-02 | True Cost monthly calculator | `/tim-kiem` | PASSED | AUTOMATED |
| UAT-03 | Strict multi-room selection (no `units[0]` fallback) | `/phong/` | PASSED | AUTOMATED |
| UAT-04 | Multi-room same-building tour | `/hanh-trinh-xem-phong` | PASSED | AUTOMATED |
| UAT-05 | Building-level visit (`BUILDING_VISIT`) | `/hanh-trinh-xem-phong` | PASSED | AUTOMATED |
| UAT-06 | Universal Favorites save & delta | `/da-luu` | PASSED | AUTOMATED |
| UAT-07 | Safe JSON backup import | `/admin` | PASSED | AUTOMATED |
| UAT-08 | Privacy-safe availability calendar | `/toa-nha/` | PASSED | AUTOMATED |
| UAT-09 | Flexible rental term comparison | `/toa-nha/` | PASSED | AUTOMATED |
| UAT-10 | Student & worker housing hubs | `/phong-tro-sinh-vien` | MANUAL_VERIFICATION_REQUIRED | MANUAL |
| UAT-11 | Corporate multi-room quotes | `/nha-o-doanh-nghiep` | PASSED | AUTOMATED |
| UAT-12 | Group Cost Splitter exact 9,850,000đ | `/nhom-tim-nha` | PASSED | AUTOMATED |
| UAT-13 | Group voting never auto-books | `/nhom-tim-nha` | PASSED | AUTOMATED |
| UAT-14 | Decision Center weighted scoring | `/quyet-dinh-thue` | PASSED | AUTOMATED |
| UAT-15 | Bulk 40-room generator & CSV | `/host` | PASSED | AUTOMATED |
| UAT-16 | Local beta support ticket | `/ho-tro` | PASSED | AUTOMATED |
| UAT-17 | Beta feedback export JSON/CSV | `/ho-tro` | PASSED | AUTOMATED |
| UAT-18 | SW update never reloads mid-form | `/` | MANUAL_VERIFICATION_REQUIRED | MANUAL |
| UAT-19 | Leaflet map & mobile drawer | `/ban-do` | MANUAL_VERIFICATION_REQUIRED | MANUAL |
| UAT-20 | Live Vercel deployment check | `/` | MANUAL_VERIFICATION_REQUIRED | MANUAL |
