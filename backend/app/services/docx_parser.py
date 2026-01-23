import zipfile
import xml.etree.ElementTree as ET
import io

def extract_text_from_docx_bytes(data: bytes) -> str | None:
    """
    Extract text from a DOCX file (bytes) using standard libraries.
    DOCX is essentially a ZIP of XML files. We read word/document.xml.
    """
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as docx_zip:
            # Read the main XML content
            xml_content = docx_zip.read('word/document.xml')
            
            # Parse XML
            root = ET.fromstring(xml_content)
            
            # XML namespace for Word
            ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
            
            # Extract text from <w:t> tags (text runs)
            text_chunks = []
            for node in root.iter():
                if node.tag.endswith('}t'): # matches w:t
                    if node.text:
                        text_chunks.append(node.text)
                elif node.tag.endswith('}br') or node.tag.endswith('}p'): # matches w:br or w:p for newlines
                    text_chunks.append("\n")
            
            return "".join(text_chunks).strip()
            
    except Exception as e:
        print(f"Error parsing DOCX: {e}")
        return None
