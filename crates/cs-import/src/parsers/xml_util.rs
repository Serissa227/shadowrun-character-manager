use quick_xml::events::{BytesStart, Event};
use quick_xml::Reader;
use std::collections::HashMap;

/// Read the text content of an XML element.
/// Assumes the reader has just consumed a Start event for the element.
pub fn read_text(reader: &mut Reader<&[u8]>) -> String {
    let mut buf = Vec::new();
    let mut text = String::new();
    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Text(e)) => {
                text.push_str(&e.unescape().unwrap_or_default());
            }
            Ok(Event::End(_)) | Ok(Event::Eof) => break,
            _ => {}
        }
        buf.clear();
    }
    text.trim().to_string()
}

/// Read all child elements of the current element as a key-value map.
/// Stops when it encounters the closing tag at the same depth.
/// Returns a map of tag_name -> text_content.
pub fn read_element_as_map(reader: &mut Reader<&[u8]>) -> HashMap<String, String> {
    let mut map = HashMap::new();
    let mut buf = Vec::new();
    let mut depth = 1u32;

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) => {
                let name = String::from_utf8_lossy(e.name().as_ref()).to_string();
                depth += 1;
                // Read the text for this child element
                let text = read_text(reader);
                // read_text consumes the End event, so depth goes back down
                depth -= 1;
                map.insert(name, text);
            }
            Ok(Event::Empty(_)) => {
                // Self-closing element, skip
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

    map
}

/// Skip over an element and all its children until the matching End tag
pub fn skip_element(reader: &mut Reader<&[u8]>) {
    let mut buf = Vec::new();
    let mut depth = 1u32;

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(_)) => depth += 1,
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
}

/// Parse a u8 with default of 0
pub fn parse_u8(s: &str) -> u8 {
    s.parse().unwrap_or(0)
}

/// Parse a u16 with default of 0
pub fn parse_u16(s: &str) -> u16 {
    s.parse().unwrap_or(0)
}

/// Parse a u32 with default of 0
pub fn parse_u32(s: &str) -> u32 {
    s.parse().unwrap_or(0)
}

/// Parse a f32 with default of 0.0
pub fn parse_f32(s: &str) -> f32 {
    s.parse().unwrap_or(0.0)
}

/// Parse a UUID from string, returning a nil UUID on failure
pub fn parse_uuid(s: &str) -> uuid::Uuid {
    uuid::Uuid::parse_str(s).unwrap_or(uuid::Uuid::nil())
}
