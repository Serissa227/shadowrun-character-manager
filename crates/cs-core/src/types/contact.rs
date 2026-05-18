use serde::{Deserialize, Serialize};

/// 人脉 / Contact
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Contact {
    pub name: String,
    /// 忠诚度 / Loyalty (1-6)
    pub loyalty: u8,
    /// 关系度 / Connection (1-6)
    pub connection: u8,
    /// 描述/身份 / Description and role
    pub description: String,
}

impl Contact {
    /// 业力花费 = 忠诚度 + 关系度 / Karma cost = loyalty + connection
    pub fn karma_cost(&self) -> u8 {
        self.loyalty + self.connection
    }
}
