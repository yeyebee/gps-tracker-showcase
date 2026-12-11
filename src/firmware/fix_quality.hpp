#pragma once
#include <cstdint>

namespace tracker {
struct FixSample {
    bool location_valid;
    std::uint32_t age_ms;
    unsigned satellites;
    unsigned hdop_hundredths;
};

// Pure adaptation of the field firmware predicate. A missing HDOP is encoded as 0.
constexpr bool usable_fix(FixSample s) {
    return s.location_valid && s.age_ms < 10000 && s.satellites >= 3
        && (s.hdop_hundredths == 0 || s.hdop_hundredths < 500);
}
}  // namespace tracker
