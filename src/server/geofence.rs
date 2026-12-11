const EARTH_R_M: f64 = 6_371_000.0;

pub fn haversine_m(lat1: f64, lng1: f64, lat2: f64, lng2: f64) -> f64 {
    let to_rad = std::f64::consts::PI / 180.0;
    let dlat = (lat2 - lat1) * to_rad;
    let dlng = (lng2 - lng1) * to_rad;
    let a = (dlat / 2.0).sin().powi(2)
        + (lat1 * to_rad).cos() * (lat2 * to_rad).cos() * (dlng / 2.0).sin().powi(2);
    2.0 * EARTH_R_M * a.sqrt().asin()
}

/// Reuse the product transition as a pure function with distances in metres.
pub fn inside_after(prev: Option<bool>, dist: f64, radius_f: f64) -> bool {
    let hyst = (radius_f * 0.3).min(10.0);
    match prev {
        None => dist <= radius_f,
        Some(true) => dist <= radius_f + hyst,
        Some(false) => dist <= radius_f - hyst,
    }
}
