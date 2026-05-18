//! Generic flat XML parser for simple data files.
//! Most Chummer XML files follow the pattern:
//! <chummer> <categories>...</categories> <things> <thing>fields...</thing> </things> </chummer>
//! This module provides a generic way to parse them.

use quick_xml::events::Event;
use quick_xml::Reader;
use std::collections::HashMap;
use std::path::Path;

use super::xml_util::*;

/// Parse a flat XML file where items are direct children of a container element.
/// `container_tag` is e.g., "spells", "weapons", "armors", etc.
/// `item_tag` is e.g., "spell", "weapon", "armor", etc.
/// Returns a Vec of HashMaps, each representing one item's fields.
pub fn parse_flat_items(
    path: &Path,
    container_tag: &str,
    item_tag: &str,
) -> Vec<HashMap<String, String>> {
    let content = std::fs::read_to_string(path)
        .unwrap_or_else(|_| panic!("Failed to read {}", path.display()));
    let mut reader = Reader::from_str(&content);
    reader.config_mut().trim_text(true);

    let mut items = Vec::new();
    let mut buf = Vec::new();
    let mut in_container = false;

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) => {
                let tag = String::from_utf8_lossy(e.name().as_ref()).to_string();
                if tag == container_tag {
                    in_container = true;
                } else if tag == item_tag && in_container {
                    let fields = parse_flat_element(&mut reader);
                    items.push(fields);
                } else if tag == "categories" || tag == "modcategories" || tag == "grades" {
                    // We handle grades separately for cyberware
                    if tag == "grades" {
                        // Skip for now; handled separately in cyberware parser
                    }
                    skip_element(&mut reader);
                }
            }
            Ok(Event::Eof) => break,
            _ => {}
        }
        buf.clear();
    }

    items
}

/// Parse a flat element - reads all direct child text elements as key-value pairs.
/// Skips nested complex elements (bonus, accessories, etc.)
fn parse_flat_element(reader: &mut Reader<&[u8]>) -> HashMap<String, String> {
    let mut fields = HashMap::new();
    let mut buf = Vec::new();
    let mut depth = 1u32;

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) => {
                let tag = String::from_utf8_lossy(e.name().as_ref()).to_string();
                depth += 1;

                // Skip complex nested elements
                match tag.as_str() {
                    "bonus" | "accessories" | "accessorymounts" | "gears"
                    | "required" | "forbidden" | "addmodcategory" | "mods"
                    | "weaponbonus" | "freeformgrids" | "programs"
                    | "subsystems" | "inherentprogram" | "allowsubsystems"
                    | "addoncategory" | "requires" | "allowgear"
                    | "bannedgrades" | "pairinclude" | "bonus_close"
                    | "adeptwayrequires" | "adeptway" => {
                        skip_element(reader);
                        depth -= 1;
                    }
                    _ => {
                        let text = read_text(reader);
                        depth -= 1;
                        fields.insert(tag, text);
                    }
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

    fields
}
