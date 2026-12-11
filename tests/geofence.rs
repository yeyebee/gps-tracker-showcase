#[path = "../src/server/geofence.rs"]
mod geofence;
use geofence::{haversine_m, inside_after};

#[test]
fn distance_is_symmetric() {
    assert_eq!(haversine_m(0., 0., 0., 0.), 0.);
    let one_degree = haversine_m(0., 0., 0., 1.);
    assert!((one_degree - 111195.).abs() < 1.);
    assert_eq!(one_degree, haversine_m(0., 1., 0., 0.));
}
#[test]
fn position_noise_does_not_create_an_extra_visit() {
    let samples = [103., 99., 90., 101., 110., 111., 95.];
    let result: Vec<bool> = samples.into_iter().scan(None, |previous, d| {
        let next = inside_after(*previous, d, 100.);
        *previous = Some(next);
        Some(next)
    }).collect();
    assert_eq!(result, [false, false, true, true, true, false, false]);
}
#[test]
fn small_sites_use_a_proportional_margin() {
    assert!(inside_after(None, 20., 20.));
    assert!(!inside_after(Some(false), 15., 20.));
    assert!(inside_after(Some(false), 14., 20.));
    assert!(inside_after(Some(true), 26., 20.));
    assert!(!inside_after(Some(true), 26.1, 20.));
}
