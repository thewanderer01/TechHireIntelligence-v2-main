import sqlite3

def add_column():
    try:
        conn = sqlite3.connect('techhire.db')
        cursor = conn.cursor()
        
        # Check if column exists
        cursor.execute("PRAGMA table_info(interviews)")
        columns = [info[1] for info in cursor.fetchall()]
        
        if 'is_archived' not in columns:
            print("Adding is_archived column...")
            cursor.execute("ALTER TABLE interviews ADD COLUMN is_archived BOOLEAN DEFAULT 0")
            conn.commit()
            print("Column added successfully.")
        else:
            print("Column is_archived already exists.")
            
        conn.close()
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    add_column()
