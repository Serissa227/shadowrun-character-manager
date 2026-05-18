use cs_core::types::metatype::*;
use quick_xml::events::Event;
use quick_xml::Reader;
use std::collections::HashMap;
use std::path::Path;

use super::xml_util::*;

fn parse_attr_range(map: &HashMap<String, String>, prefix: &str) -> AttributeRange {
    AttributeRange {
        min: parse_u8(map.get(&format!("{}min", prefix)).map(|s| s.as_str()).unwrap_or("0")),
        max: parse_u8(map.get(&format!("{}max", prefix)).map(|s| s.as_str()).unwrap_or("0")),
        aug: parse_u8(map.get(&format!("{}aug", prefix)).map(|s| s.as_str()).unwrap_or("0")),
    }
}

fn parse_metatype_from_map(map: &HashMap<String, String>) -> (uuid::Uuid, String, u16, MetatypeCategory, AttributeRange, AttributeRange, AttributeRange, AttributeRange, AttributeRange, AttributeRange, AttributeRange, AttributeRange, AttributeRange, AttributeRange, AttributeRange, String, String) {
    let id = parse_uuid(map.get("id").map(|s| s.as_str()).unwrap_or(""));
    let name = map.get("name").cloned().unwrap_or_default();
    let karma = parse_u16(map.get("karma").map(|s| s.as_str()).unwrap_or("0"));
    let category = match map.get("category").map(|s| s.as_str()).unwrap_or("") {
        "Metahuman" => MetatypeCategory::Metahuman,
        "Metavariant" => MetatypeCategory::Metavariant,
        "Metasapient" => MetatypeCategory::Metasapient,
        "Shapeshifter" => MetatypeCategory::Shapeshifter,
        _ => MetatypeCategory::Metahuman,
    };

    (
        id, name, karma, category,
        parse_attr_range(map, "bod"),
        parse_attr_range(map, "agi"),
        parse_attr_range(map, "rea"),
        parse_attr_range(map, "str"),
        parse_attr_range(map, "wil"),
        parse_attr_range(map, "log"),
        parse_attr_range(map, "int"),
        parse_attr_range(map, "cha"),
        parse_attr_range(map, "edg"),
        parse_attr_range(map, "mag"),
        parse_attr_range(map, "res"),
        map.get("source").cloned().unwrap_or_default(),
        map.get("page").cloned().unwrap_or_default(),
    )
}

/// Parse a single metatype element, including nested metavariants.
/// reader should be positioned right after `<metatype>` Start event.
fn parse_single_metatype(reader: &mut Reader<&[u8]>) -> Option<MetatypeData> {
    let mut buf = Vec::new();
    let mut fields: HashMap<String, String> = HashMap::new();
    let mut metavariants: Vec<MetavariantData> = Vec::new();
    let mut depth = 1u32;

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) => {
                let tag = String::from_utf8_lossy(e.name().as_ref()).to_string();
                depth += 1;

                if tag == "metavariants" {
                    // Parse nested metavariants
                    metavariants = parse_metavariants_block(reader);
                    depth -= 1; // metavariants block consumed its End tag
                } else if tag == "bonus" || tag == "qualities" {
                    skip_element(reader);
                    depth -= 1;
                } else {
                    let text = read_text(reader);
                    depth -= 1;
                    fields.insert(tag, text);
                }
            }
            Ok(Event::Empty(ref e)) => {
                // Self-closing elements like <bonus />
            }
            Ok(Event::End(_)) => {
                depth -= 1;
                if depth == 0 {
                    break;
                }
            }
            Ok(Event::Eof) => break,
            _ => {}
        }
        buf.clear();
    }

    let (id, name, karma, category, body, agility, reaction, strength, willpower, logic, intuition, charisma, edge, magic, resonance, source, page) = parse_metatype_from_map(&fields);

    Some(MetatypeData {
        id, name, karma, category,
        body, agility, reaction, strength, willpower, logic, intuition, charisma,
        edge, magic, resonance,
        racial_qualities: RacialQualities::default(),
        metavariants,
        source, page,
    })
}

/// Parse the <metavariants> block
fn parse_metavariants_block(reader: &mut Reader<&[u8]>) -> Vec<MetavariantData> {
    let mut variants = Vec::new();
    let mut buf = Vec::new();
    let mut depth = 1u32;

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) => {
                let tag = String::from_utf8_lossy(e.name().as_ref()).to_string();
                depth += 1;

                if tag == "metavariant" {
                    if let Some(mv) = parse_single_metavariant(reader) {
                        variants.push(mv);
                    }
                    depth -= 1; // consumed its End tag
                } else {
                    skip_element(reader);
                    depth -= 1;
                }
            }
            Ok(Event::End(_)) => {
                depth -= 1;
                if depth == 0 {
                    break;
                }
            }
            Ok(Event::Eof) => break,
            _ => {}
        }
        buf.clear();
    }

    variants
}

/// Parse a single <metavariant> element
fn parse_single_metavariant(reader: &mut Reader<&[u8]>) -> Option<MetavariantData> {
    let mut buf = Vec::new();
    let mut fields: HashMap<String, String> = HashMap::new();
    let mut depth = 1u32;

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) => {
                let tag = String::from_utf8_lossy(e.name().as_ref()).to_string();
                depth += 1;

                if tag == "bonus" || tag == "qualities" || tag == "metavariants" {
                    skip_element(reader);
                    depth -= 1;
                } else {
                    let text = read_text(reader);
                    depth -= 1;
                    fields.insert(tag, text);
                }
            }
            Ok(Event::Empty(_)) => {}
            Ok(Event::End(_)) => {
                depth -= 1;
                if depth == 0 {
                    break;
                }
            }
            Ok(Event::Eof) => break,
            _ => {}
        }
        buf.clear();
    }

    let (id, name, karma, _category, body, agility, reaction, strength, willpower, logic, intuition, charisma, edge, magic, resonance, source, page) = parse_metatype_from_map(&fields);

    Some(MetavariantData {
        id, name, karma,
        body, agility, reaction, strength, willpower, logic, intuition, charisma,
        edge, magic, resonance,
        racial_qualities: RacialQualities::default(),
        source, page,
    })
}

/// Parse the metatypes.xml file and return all metatype data
pub fn parse(path: &Path) -> Vec<MetatypeData> {
    let content = std::fs::read_to_string(path).expect("Failed to read metatypes.xml");
    let mut reader = Reader::from_str(&content);
    reader.config_mut().trim_text(true);

    let mut metatypes = Vec::new();
    let mut buf = Vec::new();
    let mut in_metatypes = false;

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) => {
                let tag = String::from_utf8_lossy(e.name().as_ref()).to_string();
                if tag == "metatypes" {
                    in_metatypes = true;
                } else if tag == "metatype" && in_metatypes {
                    if let Some(mt) = parse_single_metatype(&mut reader) {
                        metatypes.push(mt);
                    }
                } else if tag == "categories" {
                    skip_element(&mut reader);
                }
            }
            Ok(Event::Eof) => break,
            _ => {}
        }
        buf.clear();
    }

    metatypes
}
