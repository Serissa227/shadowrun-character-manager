use std::collections::hash_map::DefaultHasher;
use std::hash::{Hash, Hasher};

/// Deterministic seeded float from a string key -> [0.0, 1.0)
pub fn seeded_float(key: &str) -> f64 {
    let mut hasher = DefaultHasher::new();
    key.hash(&mut hasher);
    let h = hasher.finish();
    (h % 1_000_000) as f64 / 1_000_000.0
}

/// Compute CPI for a given room+month.
/// Returns a value in the override range if provided, else default 0.95~1.15.
pub fn compute_cpi(room_id: &str, game_month: &str, override_range: Option<(f64, f64)>) -> f64 {
    let seed = format!("{}:{}:cpi", room_id, game_month);
    let r = seeded_float(&seed);

    if let Some((min, max)) = override_range {
        min + r * (max - min)
    } else {
        // Default: 0.95 ~ 1.15, mostly trending up (median ~1.05)
        0.95 + r * 0.20
    }
}

/// Compute per-item fluctuation percentage.
/// Returns a float like 0.12 meaning +12%.
pub fn compute_item_fluctuation(
    item_name: &str,
    base_price: i64,
    game_month: &str,
    room_id: &str,
    shop_type: &str,
) -> f64 {
    let seed = format!("{}:{}:{}:{}", item_name, game_month, room_id, shop_type);
    let r = seeded_float(&seed);

    match shop_type {
        "legal" => {
            // Legal: -5% to +20%, trending expensive (median ~+8%)
            -0.05 + r * 0.25
        }
        "blackmarket" => {
            // Black market: bigger swings for expensive items
            let price_f = base_price.max(1) as f64;
            // tier: 0.0 for cheap (<100), up to 1.0 for very expensive (>10000)
            let tier = ((price_f / 100.0).log10().max(0.0).min(2.0)) / 2.0;
            let item_min = -0.15;
            let item_max = 0.30 + 0.70 * tier;
            item_min + r * (item_max - item_min)
        }
        _ => 0.0,
    }
}

/// Compute final price from base price, CPI, and item fluctuation.
pub fn compute_final_price(base_price: i64, cpi: f64, item_fluct: f64) -> i64 {
    let result = (base_price as f64) * cpi * (1.0 + item_fluct);
    result.round().max(1.0) as i64
}

/// Compute lifestyle cost with CPI applied.
pub fn compute_lifestyle_cost(base_cost: i64, cpi: f64) -> i64 {
    ((base_cost as f64) * cpi).round() as i64
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_seeded_float_deterministic() {
        let a = seeded_float("test:2077-03:cpi");
        let b = seeded_float("test:2077-03:cpi");
        assert_eq!(a, b);
        assert!(a >= 0.0 && a < 1.0);
    }

    #[test]
    fn test_seeded_float_different_keys() {
        let a = seeded_float("room1:2077-03:cpi");
        let b = seeded_float("room2:2077-03:cpi");
        assert_ne!(a, b);
    }

    #[test]
    fn test_cpi_default_range() {
        let cpi = compute_cpi("room1", "2077-03", None);
        assert!(cpi >= 0.95 && cpi <= 1.15);
    }

    #[test]
    fn test_cpi_override_range() {
        let cpi = compute_cpi("room1", "2077-03", Some((0.50, 2.00)));
        assert!(cpi >= 0.50 && cpi <= 2.00);
    }

    #[test]
    fn test_legal_fluctuation_range() {
        let f = compute_item_fluctuation("Ares Predator V", 725, "2077-03", "room1", "legal");
        assert!(f >= -0.05 && f <= 0.20);
    }

    #[test]
    fn test_blackmarket_fluctuation_range() {
        let f = compute_item_fluctuation("Panther XXL", 15000, "2077-03", "room1", "blackmarket");
        assert!(f >= -0.15 && f <= 1.00);
    }

    #[test]
    fn test_final_price_minimum_1() {
        let p = compute_final_price(1, 0.95, -0.05);
        assert!(p >= 1);
    }

    #[test]
    fn test_final_price_normal() {
        let p = compute_final_price(1000, 1.10, 0.05);
        assert_eq!(p, 1155); // 1000 * 1.10 * 1.05 = 1155
    }
}
