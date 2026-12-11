#include "../src/firmware/fix_quality.hpp"
using tracker::usable_fix;
static_assert(usable_fix({true, 9999, 3, 499}));
static_assert(usable_fix({true, 10, 4, 0}));
static_assert(!usable_fix({false, 10, 4, 200}));
static_assert(!usable_fix({true, 10000, 3, 300}));
static_assert(!usable_fix({true, 0, 2, 300}));
static_assert(!usable_fix({true, 0, 4, 500}));
int main() {}
