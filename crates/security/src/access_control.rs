use lfip_core::error::Result;
use std::collections::HashMap;

pub struct AccessControl {
    permissions: HashMap<String, Vec<String>>,
}

impl AccessControl {
    pub fn new() -> Self {
        Self {
            permissions: HashMap::new(),
        }
    }

    pub fn check_permission(&self, user: &str, resource: &str) -> bool {
        self.permissions
            .get(user)
            .map(|perms| perms.contains(&resource.to_string()))
            .unwrap_or(false)
    }

    pub fn grant_permission(&mut self, user: String, resource: String) {
        self.permissions
            .entry(user)
            .or_insert_with(Vec::new)
            .push(resource);
    }
}

impl Default for AccessControl {
    fn default() -> Self {
        Self::new()
    }
}

