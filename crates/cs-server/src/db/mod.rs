pub mod migrations;

use rusqlite::Connection;
use std::path::Path;
use std::sync::Mutex;

/// Thread-safe database wrapper
pub struct Database {
    conn: Mutex<Connection>,
}

impl Database {
    /// Open or create the server database
    pub fn open(path: &Path) -> Self {
        let conn = Connection::open(path).expect("Failed to open server database");
        conn.execute_batch("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;")
            .expect("Failed to set pragmas");
        let db = Self {
            conn: Mutex::new(conn),
        };
        db.run_migrations();
        db
    }

    /// Open in-memory database (for testing)
    pub fn open_memory() -> Self {
        let conn = Connection::open_in_memory().expect("Failed to open in-memory DB");
        conn.execute_batch("PRAGMA foreign_keys=ON;")
            .expect("Failed to set pragmas");
        let db = Self {
            conn: Mutex::new(conn),
        };
        db.run_migrations();
        db
    }

    /// Get a lock on the connection to execute queries
    pub fn conn(&self) -> std::sync::MutexGuard<'_, Connection> {
        self.conn.lock().expect("DB lock poisoned")
    }

    fn run_migrations(&self) {
        migrations::run(&self.conn());
    }
}
