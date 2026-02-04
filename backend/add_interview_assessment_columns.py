import sqlite3

def migrate():
    try:
        conn = sqlite3.connect('techhire.db')
        cursor = conn.cursor()
        
        # Check existing columns
        cursor.execute("PRAGMA table_info(interviews)")
        columns = [info[1] for info in cursor.fetchall()]

        new_columns = {
            "assessment_link": "VARCHAR(500)",
            "assessment_deadline": "DATETIME",
            "assessment_email_sent_at": "DATETIME"
        }

        for col, dtype in new_columns.items():
            if col not in columns:
                print(f"Adding column {col}...")
                cursor.execute(f"ALTER TABLE interviews ADD COLUMN {col} {dtype} DEFAULT NULL")
                print(f"Column {col} added.")
            else:
                print(f"Column {col} already exists.")
        
        conn.commit()
        conn.close()
        print("Migration complete.")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    migrate()
