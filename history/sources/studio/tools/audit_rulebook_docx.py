from pathlib import Path
from zipfile import ZipFile

from docx import Document


root = Path(r"C:\Users\Pa\Desktop\游概作业版本\2.0\godotpoemfight\规则书_DOCX")
for path in sorted(root.glob("*.docx")):
    doc = Document(path)
    text = "\n".join(p.text for p in doc.paragraphs)
    text += "\n" + "\n".join(
        cell.text for table in doc.tables for row in table.rows for cell in row.cells
    )
    placeholders = [x for x in ("TODO", "TBD", "[[", "]]", "PLACEHOLDER") if x in text]
    with ZipFile(path) as archive:
        names = set(archive.namelist())
        document_xml_size = len(archive.read("word/document.xml"))
    print(path.name)
    print(
        {
            "paragraphs": len(doc.paragraphs),
            "tables": len(doc.tables),
            "headings": sum(p.style.name.startswith("Heading") for p in doc.paragraphs),
            "characters": len(text),
            "sections": len(doc.sections),
            "placeholders": placeholders,
            "has_numbering": "word/numbering.xml" in names,
            "document_xml_bytes": document_xml_size,
        }
    )
