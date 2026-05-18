use quick_xml::events::Event;
use quick_xml::Reader;
use std::path::Path;

use super::xml_util::*;

/// Parsed skill data (flat struct for DB insertion)
#[derive(Debug)]
pub struct SkillRow {
    pub id: String,
    pub name: String,
    pub attribute: String,
    pub category: String,
    pub can_default: bool,
    pub skill_group: Option<String>,
    pub source: String,
    pub page: String,
    pub specializations: Vec<String>,
}

pub fn parse(path: &Path) -> Vec<SkillRow> {
    let content = std::fs::read_to_string(path).expect("Failed to read skills.xml");
    let mut reader = Reader::from_str(&content);
    reader.config_mut().trim_text(true);

    let mut skills = Vec::new();
    let mut buf = Vec::new();
    let mut in_skills = false;

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) => {
                let tag = String::from_utf8_lossy(e.name().as_ref()).to_string();
                if tag == "skills" {
                    in_skills = true;
                } else if tag == "skill" && in_skills {
                    if let Some(s) = parse_skill(&mut reader) {
                        skills.push(s);
                    }
                } else if tag == "categories" || tag == "skillgroups" {
                    skip_element(&mut reader);
                }
            }
            Ok(Event::Eof) => break,
            _ => {}
        }
        buf.clear();
    }

    skills
}

fn parse_skill(reader: &mut Reader<&[u8]>) -> Option<SkillRow> {
    let mut buf = Vec::new();
    let mut depth = 1u32;
    let mut fields = std::collections::HashMap::new();
    let mut specs = Vec::new();

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) => {
                let tag = String::from_utf8_lossy(e.name().as_ref()).to_string();
                depth += 1;

                if tag == "specs" {
                    specs = parse_specs(reader);
                    depth -= 1;
                } else if tag == "bonus" {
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

    let id = fields.get("id").cloned().unwrap_or_default();
    let name = fields.get("name").cloned().unwrap_or_default();
    if name.is_empty() {
        return None;
    }

    Some(SkillRow {
        id,
        name,
        attribute: fields.get("attribute").cloned().unwrap_or_default(),
        category: fields.get("category").cloned().unwrap_or_default(),
        can_default: fields.get("default").map(|s| s == "True" || s == "true").unwrap_or(false),
        skill_group: fields.get("skillgroup").cloned().filter(|s| !s.is_empty()),
        source: fields.get("source").cloned().unwrap_or_default(),
        page: fields.get("page").cloned().unwrap_or_default(),
        specializations: specs,
    })
}

fn parse_specs(reader: &mut Reader<&[u8]>) -> Vec<String> {
    let mut specs = Vec::new();
    let mut buf = Vec::new();
    let mut depth = 1u32;

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) => {
                let tag = String::from_utf8_lossy(e.name().as_ref()).to_string();
                depth += 1;
                if tag == "spec" {
                    let text = read_text(reader);
                    depth -= 1;
                    if !text.is_empty() {
                        specs.push(text);
                    }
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

    specs
}
