import sqlite3
import os

def migrate_db():
    print("Starting migration (Direct SQLite mode)...")
    
    db_path = 'techhire.db'
    if not os.path.exists(db_path):
        print(f"Database {db_path} not found in current directory: {os.getcwd()}")
        return

    try:
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        
        # Check if table exists
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='shortlists'")
        if not cursor.fetchone():
            print("Table 'shortlists' does not exist!")
            return

        # Check existing columns
        cursor.execute("PRAGMA table_info(shortlists)")
        existing_columns = [info[1] for info in cursor.fetchall()]
        print(f"Existing columns: {existing_columns}")

        columns_to_add = [
            ("forwarded_company_name", "VARCHAR(255)"),
            ("placement_confirmed_at", "DATETIME")
        ]
        
        for col_name, col_type in columns_to_add:
            if col_name not in existing_columns:
                print(f"Adding column: {col_name}...")
                try:
                    cursor.execute(f"ALTER TABLE shortlists ADD COLUMN {col_name} {col_type}")
                    print(f"Added {col_name}")
                except Exception as e:
                    print(f"Error adding {col_name}: {e}")
            else:
                print(f"Column {col_name} already exists.")

        conn.commit()
        conn.close()
        print("Migration completed.")
        
    except Exception as e:
        print(f"Database error: {e}")

if __name__ == "__main__":
    migrate_db()
