//! # cs-core — 暗影核心规则引擎
//!
//! Shadowrun Core Rules Engine
//!
//! Pure Rust library implementing:
//! - SR5 data models for the 800 karma point-buy system
//! - Karma calculator
//! - Rule validator
//! - .sr / .srsession file export/import

pub mod export;
pub mod i18n;
pub mod karma;
pub mod rules;
pub mod types;
